-- PESAN v4: pesan TERSIMPAN secara default, "pesan hilang otomatis" jadi opsi per percakapan,
--           status online + terakhir dilihat, dan centang terkirim / sampai / dibaca.
-- Jalankan SETELAH schema_pesan.sql, schema_pesan_v2.sql, schema_pesan_v3.sql. Aman diulang.
--
-- Yang berubah dibanding v1-v3:
--  1) Pesan baru TIDAK lagi hilang 10 menit. Default: tersimpan (expires_at = 'infinity').
--     Tiap percakapan punya chat_threads.disappear_s (0 = mati, 600 / 3600 / 86400 / 604800 detik). Berlaku untuk pesan BARU, untuk kedua pihak.
--     Pesan lama tidak diubah. Kuota file tersimpan 100 MB per pengirim (file yang hilang otomatis tidak dihitung).
--  2) Pengganti fitur "Simpan pesan" (chat_prefs.keep, chat_keep, dua pihak harus setuju) yang sudah ada di database:
--     chat_keep jadi no-op, trigger blokir tidak lagi memendekkan umur pesan. Kolom chat_prefs.keep dibiarkan.
--  3) Presence: tabel chat_presence (last_seen + sakelar tampil/sembunyi). Hanya lawan bicara yang bisa melihat (lewat fungsi),
--     dan hanya bila kedua pihak sama-sama menampilkan status. Online = ping < 100 detik.
--  4) Centang: chat_messages.delivered_at (diisi perangkat penerima) selain read_at yang sudah ada.
-- chat_inbox() diganti: kolom keep_* dihapus; tambah disappear_s, last_delivered, peer_online, peer_seen.
-- chat_send, chat_purge, trigger push, dan kebijakan RLS TIDAK diubah.

-- 1) Kolom
alter table chat_threads add column if not exists disappear_s int not null default 0;
do $$ begin
  alter table chat_threads add constraint chat_threads_disappear_chk check (disappear_s in (0,600,3600,86400,604800));
exception when duplicate_object then null; end $$;
alter table chat_messages add column if not exists delivered_at timestamptz;
alter table chat_messages alter column expires_at set default 'infinity';
create index if not exists chat_msg_undelivered on chat_messages(thread_id) where delivered_at is null;
create index if not exists chat_msg_keepfile on chat_messages(sender_id) where file_path is not null and expires_at='infinity';

create table if not exists chat_presence(
  user_id uuid primary key references profiles(id) on delete cascade,
  last_seen timestamptz not null default now(),
  show boolean not null default true);
alter table chat_presence enable row level security;   -- tanpa policy: hanya lewat fungsi di bawah

-- 2) Umur pesan ditentukan saat disimpan: ikut pengaturan percakapan, bukan default 10 menit.
create or replace function chat_keep_trg() returns trigger language plpgsql security definer set search_path=public as $$
declare d int;
begin
  select coalesce(disappear_s,0) into d from chat_threads where id=new.thread_id;
  if coalesce(d,0)>0 then
    new.expires_at:=now()+make_interval(secs=>d);
  else
    new.expires_at:='infinity';
    if new.file_size is not null and coalesce((select sum(file_size) from chat_messages where sender_id=new.sender_id and file_path is not null and expires_at='infinity'),0)+new.file_size>104857600 then
      raise exception 'Kuota file tersimpan 100 MB penuh. Tarik file lama atau aktifkan pesan hilang otomatis.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_chat_keep on chat_messages;
create trigger trg_chat_keep before insert on chat_messages for each row execute function chat_keep_trg();

-- Fitur lama "Simpan pesan" dimatikan (tidak dipakai lagi).
create or replace function chat_keep(p_thread uuid,p_on boolean) returns boolean language sql security definer set search_path=public as $$ select false $$;
create or replace function chat_block_keep_off() returns trigger language plpgsql security definer set search_path=public as $$
begin return new; end $$;

-- 3) Pesan hilang otomatis (opsional). p_secs: 0 = mati, 600, 3600, 86400, 604800.
create or replace function chat_set_disappear(p_thread uuid,p_secs int) returns int language plpgsql security definer set search_path=public as $$
declare t chat_threads; s int:=coalesce(p_secs,0);
begin
  if auth.uid() is null then raise exception 'Masuk dulu.'; end if;
  if s not in (0,600,3600,86400,604800) then raise exception 'Pilihan tidak valid.'; end if;
  select * into t from chat_threads where id=p_thread and auth.uid() in (user_a,user_b);
  if t.id is null then raise exception 'Percakapan tidak ditemukan.'; end if;
  perform _chat_guard(case when t.user_a=auth.uid() then t.user_b else t.user_a end);
  update chat_threads set disappear_s=s where id=p_thread;
  return s;
end $$;

-- 4) Presence
create or replace function chat_ping() returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then return; end if;
  insert into chat_presence(user_id,last_seen) values(auth.uid(),now())
  on conflict(user_id) do update set last_seen=now() where chat_presence.last_seen<now()-interval '20 seconds';
end $$;
create or replace function chat_presence_set(p_show boolean) returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Masuk dulu.'; end if;
  insert into chat_presence(user_id,show) values(auth.uid(),coalesce(p_show,true))
  on conflict(user_id) do update set show=coalesce(p_show,true);
end $$;
create or replace function chat_presence_get() returns boolean language sql security definer stable set search_path=public as $$
  select coalesce((select show from chat_presence where user_id=auth.uid()),true) $$;
-- Status lawan bicara. Nol baris = tidak terlihat (disembunyikan salah satu pihak, diblokir, atau bukan lawan bicara).
create or replace function chat_peer_status(p_user uuid) returns table(online boolean,last_seen timestamptz)
language sql security definer stable set search_path=public as $$
  select coalesce(po.last_seen>now()-interval '100 seconds',false),po.last_seen
  from chat_threads t left join chat_presence po on po.user_id=p_user
  where auth.uid() in (t.user_a,t.user_b) and p_user in (t.user_a,t.user_b) and p_user<>auth.uid()
    and coalesce(po.show,true)
    and coalesce((select show from chat_presence where user_id=auth.uid()),true)
    and not exists(select 1 from chat_blocks b where (b.blocker=auth.uid() and b.blocked=p_user) or (b.blocker=p_user and b.blocked=auth.uid()))
  limit 1 $$;

-- 5) Centang: terkirim (✓) -> sampai (✓✓ abu-abu, perangkat penerima menerima) -> dibaca (✓✓ biru)
create or replace function chat_mark_delivered() returns void language sql security definer set search_path=public as $$
  update chat_messages m set delivered_at=now() from chat_threads t
   where t.id=m.thread_id and auth.uid() in (t.user_a,t.user_b) and m.sender_id<>auth.uid() and m.delivered_at is null and m.expires_at>now() $$;
create or replace function chat_mark_read(p_thread uuid) returns void language sql security definer set search_path=public as $$
  update chat_messages set read_at=now(),delivered_at=coalesce(delivered_at,now()) where thread_id=p_thread and sender_id<>auth.uid() and read_at is null and expires_at>now()
   and exists(select 1 from chat_threads t where t.id=p_thread and auth.uid() in (t.user_a,t.user_b)) $$;
create or replace function chat_mark_all_read() returns void language sql security definer set search_path=public as $$
  update chat_messages m set read_at=now(),delivered_at=coalesce(m.delivered_at,now()) from chat_threads t
   where t.id=m.thread_id and auth.uid() in (t.user_a,t.user_b) and m.sender_id<>auth.uid() and m.read_at is null and m.expires_at>now() $$;

-- 6) Kotak masuk v4
drop function if exists chat_inbox();
create or replace function chat_inbox() returns table(thread_id uuid,other_id uuid,nickname text,avatar_url text,verified boolean,status text,started_by uuid,last_at timestamptz,unread int,last_kind text,last_body text,blocked boolean,pinned boolean,muted boolean,archived boolean,last_mine boolean,last_read boolean,last_msg_at timestamptz,disappear_s int,last_delivered boolean,peer_online boolean,peer_seen timestamptz)
language sql security definer stable set search_path=public as $$
  select t.id,o.id,o.nickname,o.avatar_url,o.verified,t.status,t.started_by,t.last_at,
   (select count(*)::int from chat_messages m where m.thread_id=t.id and m.sender_id<>auth.uid() and m.read_at is null and m.expires_at>now()),
   lm.kind,lm.body,exists(select 1 from chat_blocks b where b.blocker=auth.uid() and b.blocked=o.id),
   coalesce(pf.pinned,false),coalesce(pf.muted,false),coalesce(pf.archived,false),
   coalesce(lm.sender_id=auth.uid(),false),coalesce(lm.read_at is not null,false),lm.created_at,
   t.disappear_s,coalesce(lm.delivered_at is not null,false),
   case when vz.v then coalesce(pr.last_seen>now()-interval '100 seconds',false) end,
   case when vz.v then pr.last_seen end
  from chat_threads t join profiles o on o.id=case when t.user_a=auth.uid() then t.user_b else t.user_a end
  left join lateral (select kind,body,sender_id,read_at,delivered_at,created_at from chat_messages m where m.thread_id=t.id and m.expires_at>now() order by created_at desc limit 1) lm on true
  left join chat_prefs pf on pf.thread_id=t.id and pf.user_id=auth.uid()
  left join chat_presence pr on pr.user_id=o.id
  left join chat_presence pm on pm.user_id=auth.uid()
  cross join lateral (select coalesce(pr.show,true) and coalesce(pm.show,true)
     and not exists(select 1 from chat_blocks b where (b.blocker=auth.uid() and b.blocked=o.id) or (b.blocker=o.id and b.blocked=auth.uid())) as v) vz
  where auth.uid() in (t.user_a,t.user_b)
  order by coalesce(pf.pinned,false) desc,t.last_at desc $$;

revoke all on function chat_keep,chat_set_disappear,chat_ping,chat_presence_set,chat_presence_get,chat_peer_status,chat_mark_delivered,chat_mark_read,chat_mark_all_read,chat_inbox,chat_keep_trg,chat_block_keep_off from public,anon;
grant execute on function chat_keep,chat_set_disappear,chat_ping,chat_presence_set,chat_presence_get,chat_peer_status,chat_mark_delivered,chat_mark_read,chat_mark_all_read,chat_inbox to authenticated;
