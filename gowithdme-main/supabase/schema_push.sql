-- GoWithDME: notifikasi konser di kota pengguna (Web Push), opsional dan diaktifkan sendiri di Profil.
-- Jalankan di Supabase > SQL Editor. Aman dijalankan ulang. Panduan lengkap: supabase/PUSH.md
--
-- Cara kerja:
--  * Profil memanggil push_save(...) setelah pengguna menekan "Aktifkan notifikasi": langganan + kota + jangkauan + jenis acara.
--  * Sekali sehari (10.00 WIB) pg_cron memanggil Edge Function push-digest. Fungsi itu meminta push_digest_due() (siapa yang punya
--    event baru yang cocok), mengirim SATU ringkasan per langganan, lalu menandai last_sent_at.
--  * Event dianggap "baru" bila published_at-nya lebih baru dari last_sent_at langganan itu (langganan baru mulai dari saat diaktifkan,
--    jadi tidak ada banjir event lama).
--  * Koordinat pengguna tidak pernah disimpan: hanya nama kota dalam jangkauan yang dihitung di peramban.

-- 1) published_at: kapan event mulai terbit (created_at tidak cukup: draf yang baru dipublikasikan punya created_at lama)
alter table events add column if not exists published_at timestamptz;
update events set published_at = created_at where published_at is null and status = 'published';

create or replace function events_set_published_at() returns trigger
language plpgsql as $$
begin
  if new.status = 'published' and (TG_OP = 'INSERT' or old.status is distinct from 'published') then
    new.published_at := now();
  end if;
  return new;
end $$;
drop trigger if exists events_published_at on events;
create trigger events_published_at before insert or update of status on events
  for each row execute function events_set_published_at();

-- 2) Tabel langganan
create table if not exists push_subscriptions(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null,
  auth text not null,
  city text not null,
  radius_km int not null default 25 check (radius_km in (0, 10, 25, 50)),
  cities text[] not null,                                   -- kota dalam jangkauan (termasuk kota pilihan), dihitung di peramban
  categories text[] not null default array['konser'],
  lang text not null default 'id' check (lang in ('id', 'en')),
  created_at timestamptz not null default now(),
  last_sent_at timestamptz not null default now(),
  fail_count int not null default 0
);
create index if not exists push_subscriptions_user on push_subscriptions(user_id);

alter table push_subscriptions enable row level security;
drop policy if exists "baca langganan sendiri" on push_subscriptions;
create policy "baca langganan sendiri" on push_subscriptions for select to authenticated using (auth.uid() = user_id);
drop policy if exists "hapus langganan sendiri" on push_subscriptions;
create policy "hapus langganan sendiri" on push_subscriptions for delete to authenticated using (auth.uid() = user_id);
-- tanpa policy insert/update: menulis hanya lewat push_save (di bawah) atau service role (Edge Function)
revoke insert, update on push_subscriptions from anon, authenticated;

-- 3) Simpan / ubah langganan (pengguna login). Satu perangkat = satu endpoint; ganti akun di perangkat yang sama memindahkan langganannya.
create or replace function push_save(
  p_endpoint text, p_p256dh text, p_auth text, p_city text, p_radius int,
  p_cities text[], p_categories text[], p_lang text default 'id'
) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cats text[]; cts text[];
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then raise exception 'endpoint tidak valid'; end if;
  if coalesce(length(p_p256dh), 0) not between 20 and 200 or coalesce(length(p_auth), 0) not between 8 and 100 then raise exception 'kunci tidak valid'; end if;
  if p_radius is null or p_radius not in (0, 10, 25, 50) then raise exception 'jangkauan tidak valid'; end if;
  if coalesce(length(trim(p_city)), 0) not between 1 and 60 then raise exception 'kota tidak valid'; end if;

  select coalesce(array_agg(distinct c), '{}') into cats from unnest(p_categories) c where c in ('konser', 'festival');
  if cardinality(cats) = 0 then raise exception 'jenis acara tidak valid'; end if;

  select coalesce(array_agg(n), '{}') into cts
    from (select left(trim(x), 60) as n from unnest(p_cities) x where trim(x) <> '' limit 40) q;
  if cardinality(cts) = 0 then raise exception 'daftar kota kosong'; end if;

  insert into push_subscriptions(user_id, endpoint, p256dh, auth, city, radius_km, cities, categories, lang)
  values (uid, p_endpoint, p_p256dh, p_auth, left(trim(p_city), 60), p_radius, cts, cats, case when p_lang = 'en' then 'en' else 'id' end)
  on conflict (endpoint) do update set
    last_sent_at = case when push_subscriptions.user_id = excluded.user_id then push_subscriptions.last_sent_at else now() end,
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, city = excluded.city,
    radius_km = excluded.radius_km, cities = excluded.cities, categories = excluded.categories, lang = excluded.lang, fail_count = 0;

  -- paling banyak 5 perangkat per pengguna (yang terlama dibuang)
  delete from push_subscriptions
   where user_id = uid
     and id not in (select id from push_subscriptions where user_id = uid order by created_at desc limit 5);
end $$;

create or replace function push_remove(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

revoke all on function push_save(text, text, text, text, int, text[], text[], text) from public, anon;
revoke all on function push_remove(text) from public, anon;
grant execute on function push_save(text, text, text, text, int, text[], text[], text) to authenticated;
grant execute on function push_remove(text) to authenticated;

-- 4) Siapa yang perlu dikabari: hanya dipanggil Edge Function (service role)
create or replace function push_digest_due(p_limit int default 500)
returns table(sub_id bigint, endpoint text, p256dh text, auth text, lang text, city text, events jsonb)
language sql security definer set search_path = public as $$
  select s.id, s.endpoint, s.p256dh, s.auth, s.lang, s.city, m.ev
    from push_subscriptions s
    cross join lateral (
      select jsonb_agg(jsonb_build_object('title', q.title, 'title_en', q.title_en, 'slug', q.slug, 'city', q.city, 'date', q.event_date)
                       order by q.event_date) as ev
        from (
          select e.title, e.title_en, e.slug, c.name as city, e.event_date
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
   order by s.id
   limit greatest(1, least(coalesce(p_limit, 500), 2000));
$$;
revoke all on function push_digest_due(int) from public, anon, authenticated;
grant execute on function push_digest_due(int) to service_role;

-- 5) Jadwal harian 10.00 WIB (03.00 UTC): memanggil Edge Function lewat pg_net dengan rahasia dari Vault.
--    LANGKAH SEKALI SAJA sebelum jadwal bisa berjalan (di SQL Editor, ganti isinya dengan string acak panjang):
--       select vault.create_secret('GANTI_DENGAN_RAHASIA_ACAK', 'push_cron_secret');
--    Nilai yang sama harus dipasang sebagai secret PUSH_CRON_SECRET di Edge Function (lihat supabase/PUSH.md).
create extension if not exists pg_net with schema extensions;

create or replace function push_digest_kick() returns void
language plpgsql security definer set search_path = public, extensions, vault as $$
declare sec text;
begin
  select decrypted_secret into sec from vault.decrypted_secrets where name = 'push_cron_secret' limit 1;
  if sec is null then return; end if;   -- belum diatur: tidak berbuat apa-apa
  perform net.http_post(
    url     := 'https://jhqkylnqvhrljpaknjcg.supabase.co/functions/v1/push-digest',
    body    := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', sec));
exception when others then
  return;
end $$;
revoke all on function push_digest_kick() from public, anon, authenticated;

do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule('push_digest') where exists(select 1 from cron.job where jobname = 'push_digest');
  perform cron.schedule('push_digest', '0 3 * * *', 'select push_digest_kick()');
exception when others then raise notice 'pg_cron belum aktif: aktifkan di Database > Extensions, lalu jalankan ulang blok ini.'; end $$;

-- Cek:
--   select count(*) from push_subscriptions;                                      -- jumlah langganan
--   select * from push_digest_due();                                              -- siapa yang akan dikabari sekarang (tidak mengirim)
--   select push_digest_kick();                                                    -- kirim sekarang (sungguhan)
--   select id, status_code, left(content::text, 120) from net._http_response order by id desc limit 5;
--   select jobid, schedule, active from cron.job where jobname = 'push_digest';
