-- GoWithDME: notifikasi lanjutan (PWA). Jalankan di Supabase > SQL Editor SETELAH schema_push.sql, push_poster.sql, schema_komunitas.sql.
-- Aman dijalankan ulang. Panduan: supabase/PUSH.md (bagian "Notifikasi lanjutan").
--
-- Tiga hal:
--  1) event_saved      : event tersimpan pengguna yang login (sebelumnya hanya di localStorage perangkat, jadi server tidak bisa mengingatkan).
--  2) push_queue       : antrean notifikasi non-digest. Diisi trigger (status pengajuan) dan jadwal harian (pengingat event tersimpan).
--  3) Batas 1 notifikasi/hari: pengingat event tersimpan didahulukan; digest event baru dilewati untuk pengguna yang sudah dikabari
--     pengingat hari itu (event barunya tidak hilang, ikut terkirim pada digest berikutnya). Kabar status pengajuan tidak dihitung
--     (hasil dari tindakan pengguna sendiri, jarang).
-- Hanya pengguna yang SUDAH mengaktifkan notifikasi (ada baris push_subscriptions) yang diantre. Tanpa koordinat, tanpa data baru yang pribadi.

-- 1) Event tersimpan ------------------------------------------------------------------------------------------------------
create table if not exists event_saved(
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references events(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
create index if not exists event_saved_event on event_saved(event_id);
alter table event_saved enable row level security;
drop policy if exists "baca tersimpan sendiri" on event_saved;
create policy "baca tersimpan sendiri" on event_saved for select to authenticated using (auth.uid() = user_id);
revoke all on event_saved from anon;
revoke insert, update, delete on event_saved from authenticated;   -- menulis hanya lewat saved_add / saved_remove

create or replace function saved_add(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); room int; n int := 0;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  room := 200 - (select count(*) from event_saved where user_id = uid);   -- paling banyak 200 event tersimpan per akun
  if room <= 0 then return 0; end if;
  insert into event_saved(user_id, event_id)
  select uid, e.id from events e
   where e.id = any (coalesce(p_ids, '{}'::uuid[])) and e.status = 'published'
   limit room
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function saved_remove(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int := 0;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  delete from event_saved where user_id = uid and event_id = any (coalesce(p_ids, '{}'::uuid[]));
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function saved_add(uuid[]), saved_remove(uuid[]) from public, anon;
grant execute on function saved_add(uuid[]), saved_remove(uuid[]) to authenticated;

-- 2) Antrean ---------------------------------------------------------------------------------------------------------------
create table if not exists push_queue(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('status_ok', 'status_no', 'saved_start', 'saved_end')),
  event_id uuid not null references events(id) on delete cascade,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (user_id, kind, event_id)          -- satu kabar per jenis per event per pengguna, jadi jadwal yang jalan ulang tidak menggandakan
);
create index if not exists push_queue_pending on push_queue(kind, created_at) where sent_at is null;
alter table push_queue enable row level security;
revoke all on push_queue from anon, authenticated;

-- Memanggil Edge Function push-digest untuk memproses antrean (p_mode: 'status' atau 'saved'). Pola sama dengan push_digest_kick.
create or replace function push_queue_kick(p_mode text) returns void
language plpgsql security definer set search_path = public, extensions, vault as $$
declare sec text;
begin
  select decrypted_secret into sec from vault.decrypted_secrets where name = 'push_cron_secret' limit 1;
  if sec is null then return; end if;
  perform net.http_post(
    url     := 'https://jhqkylnqvhrljpaknjcg.supabase.co/functions/v1/push-digest',
    body    := jsonb_build_object('queue', case when p_mode = 'saved' then 'saved' else 'status' end),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', sec));
exception when others then
  return;
end $$;
revoke all on function push_queue_kick(text) from public, anon, authenticated;

-- 2a) Status pengajuan: event berpindah dari pending/rejected menjadi published/rejected -> kabari pengaju.
--     Alasan penolakan diisi admin_review_event SESUDAH status berubah, jadi dibaca saat pengiriman (push_queue_due), bukan di sini.
create or replace function push_status_enqueue() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  select s.user_id into uid from event_submissions s where s.event_id = new.id;
  if uid is not null and exists (select 1 from push_subscriptions p where p.user_id = uid) then
    insert into push_queue(user_id, kind, event_id)
    values (uid, case when new.status = 'published' then 'status_ok' else 'status_no' end, new.id)
    on conflict do nothing;
    perform push_queue_kick('status');
  end if;
  return null;
exception when others then
  return null;      -- notifikasi tidak boleh menggagalkan persetujuan admin
end $$;

drop trigger if exists push_status_t on events;
create trigger push_status_t after update of status on events
  for each row
  when (old.status in ('pending', 'rejected') and new.status in ('published', 'rejected') and old.status is distinct from new.status)
  execute function push_status_enqueue();

-- 2b) Pengingat event tersimpan, dijalankan harian 09.30 WIB:
--     saved_start = acara mulai BESOK; saved_end = acara multi-hari yang sedang berjalan dan hari terakhirnya BESOK.
create or replace function push_saved_enqueue() returns int
language plpgsql security definer set search_path = public as $$
declare t date := (now() at time zone 'Asia/Jakarta')::date; n int := 0;
begin
  with ins as (
    insert into push_queue(user_id, kind, event_id)
    select sv.user_id, case when e.event_date = t + 1 then 'saved_start' else 'saved_end' end, e.id
      from event_saved sv
      join events e on e.id = sv.event_id
     where e.status = 'published'
       and exists (select 1 from push_subscriptions s where s.user_id = sv.user_id)
       and (e.event_date = t + 1
            or (e.end_date is not null and e.end_date > e.event_date and e.event_date <= t and e.end_date = t + 1))
    on conflict do nothing
    returning 1)
  select count(*) into n from ins;
  delete from push_queue where created_at < now() - interval '14 days';
  return n;
end $$;
revoke all on function push_saved_enqueue() from public, anon, authenticated;

create or replace function push_saved_run() returns void
language plpgsql security definer set search_path = public as $$
begin
  if push_saved_enqueue() > 0 then perform push_queue_kick('saved'); end if;
end $$;
revoke all on function push_saved_run() from public, anon, authenticated;

-- 2c) Siapa yang dikirimi dari antrean: hanya Edge Function (service role).
--     status: satu baris per (kabar, perangkat). saved: satu baris per perangkat, semua pengingat pengguna itu digabung jadi satu notifikasi.
create or replace function push_queue_due(p_mode text, p_limit int default 500)
returns table(sub_id bigint, endpoint text, p256dh text, auth text, lang text, queue_ids bigint[], items jsonb)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare lim int := greatest(1, least(coalesce(p_limit, 500), 2000)); t date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if p_mode = 'status' then
    return query
    select s.id, s.endpoint, s.p256dh, s.auth, s.lang, array[q.id],
           jsonb_build_array(jsonb_build_object('kind', q.kind, 'title', e.title, 'title_en', e.title_en, 'slug', e.slug,
                                                'city', c.name, 'date', e.event_date, 'note', es.reject_reason))
      from push_queue q
      join events e on e.id = q.event_id
      left join cities c on c.id = e.city_id
      left join event_submissions es on es.event_id = q.event_id
      join push_subscriptions s on s.user_id = q.user_id
     where q.sent_at is null and q.kind in ('status_ok', 'status_no') and q.created_at > now() - interval '3 days'
     order by q.id, s.id
     limit lim;
  else
    return query
    select s.id, s.endpoint, s.p256dh, s.auth, s.lang, m.ids, m.items
      from push_subscriptions s
      cross join lateral (
        select array_agg(q.id order by e.event_date, q.id) as ids,
               jsonb_agg(jsonb_build_object('kind', q.kind, 'title', e.title, 'title_en', e.title_en, 'slug', e.slug,
                                            'city', c.name, 'date', e.event_date, 'end', e.end_date)
                         order by e.event_date, q.id) as items
          from push_queue q
          join events e on e.id = q.event_id
          left join cities c on c.id = e.city_id
         where q.user_id = s.user_id and q.sent_at is null and q.kind in ('saved_start', 'saved_end')
           and q.created_at > now() - interval '2 days'
           and e.status = 'published' and coalesce(e.end_date, e.event_date) >= t
      ) m
     where m.ids is not null
     order by s.id
     limit lim;
  end if;
end $$;
revoke all on function push_queue_due(text, int) from public, anon, authenticated;
grant execute on function push_queue_due(text, int) to service_role;

create or replace function push_queue_done(p_ids bigint[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  update push_queue set sent_at = now() where id = any (coalesce(p_ids, '{}'::bigint[])) and sent_at is null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function push_queue_done(bigint[]) from public, anon, authenticated;
grant execute on function push_queue_done(bigint[]) to service_role;

-- 3) Batas 1 notifikasi/hari: digest event baru dilewati bila pengguna sudah dikabari pengingat event tersimpan dalam 20 jam terakhir.
--    Isi di bawah = definisi yang sedang aktif (dengan poster, push_poster.sql) + satu syarat tambahan.
create or replace function push_digest_due(p_limit int default 500)
returns table(sub_id bigint, endpoint text, p256dh text, auth text, lang text, city text, events jsonb)
language sql security definer set search_path = public as $$
  select s.id, s.endpoint, s.p256dh, s.auth, s.lang, s.city, m.ev
    from push_subscriptions s
    cross join lateral (
      select jsonb_agg(jsonb_build_object('title', q.title, 'title_en', q.title_en, 'slug', q.slug, 'city', q.city, 'date', q.event_date, 'poster', q.poster_url)
                       order by q.event_date) as ev
        from (
          select e.title, e.title_en, e.slug, c.name as city, e.event_date, e.poster_url
            from events e join cities c on c.id = e.city_id
           where e.status = 'published'
             and coalesce(e.published_at, e.created_at) > s.last_sent_at
             and e.event_date >= (now() at time zone 'Asia/Jakarta')::date
             and e.category = any (s.categories)
             and lower(c.name) in (select lower(x) from unnest(s.cities) x)
           order by e.event_date
           limit 20
        ) q
    ) m
   where m.ev is not null
     and not exists (select 1 from push_queue pq
                      where pq.user_id = s.user_id and pq.kind in ('saved_start', 'saved_end') and pq.sent_at > now() - interval '20 hours')
   order by s.id
   limit greatest(1, least(coalesce(p_limit, 500), 2000));
$$;
revoke all on function push_digest_due(int) from public, anon, authenticated;
grant execute on function push_digest_due(int) to service_role;

-- 4) Jadwal pengingat: 09.30 WIB (02.30 UTC), setengah jam sebelum digest 10.00 WIB.
do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule('push_saved') where exists (select 1 from cron.job where jobname = 'push_saved');
  perform cron.schedule('push_saved', '30 2 * * *', 'select push_saved_run()');
exception when others then raise notice 'pg_cron belum aktif: aktifkan di Database > Extensions, lalu jalankan ulang blok ini.'; end $$;

-- Cek:
--   select * from push_queue order by id desc limit 20;
--   select push_saved_enqueue();                    -- isi antrean pengingat sekarang (tidak mengirim)
--   select * from push_queue_due('saved');          -- siapa yang akan dikirimi (tidak mengirim)
--   select jobid, schedule, active from cron.job where jobname = 'push_saved';
