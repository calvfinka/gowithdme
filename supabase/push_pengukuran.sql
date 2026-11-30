-- GoWithDME: pengukuran notifikasi (Sesi 2). Jalankan di Supabase > SQL Editor SETELAH schema_push.sql. Aman dijalankan ulang.
-- Lalu jalankan admin_push_stats.sql (repo admin) supaya angkanya tampil di Panel Admin > Notifikasi.
--
-- Yang dicatat (tanpa data pribadi):
--   push_log       : satu baris per putaran kirim terjadwal (berapa dituju, terkirim, mati, gagal, cara pencatatan).
--   push_tap_seen  : pengguna yang membuka situs lewat ketukan notifikasi, SATU baris per pengguna per hari (tidak bisa digelembungkan).
-- Isi notifikasi, alamat perangkat, dan lokasi tidak disimpan. Data lebih dari 180 hari dibuang otomatis.

create table if not exists push_log(
  id bigserial primary key,
  created_at timestamptz not null default now(),
  due int not null default 0,
  sent int not null default 0,
  dead int not null default 0,
  failed int not null default 0,
  mark_via text
);
create index if not exists push_log_created on push_log(created_at desc);
alter table push_log enable row level security;
revoke all on push_log from anon, authenticated;

create table if not exists push_tap_seen(
  day date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (day, user_id)
);
alter table push_tap_seen enable row level security;
revoke all on push_tap_seen from anon, authenticated;

-- Dipanggil Edge Function (service role) setelah satu putaran kirim selesai.
create or replace function push_log_add(p_due int, p_sent int, p_dead int, p_failed int, p_via text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into push_log(due, sent, dead, failed, mark_via)
  values (greatest(0, coalesce(p_due, 0)), greatest(0, coalesce(p_sent, 0)), greatest(0, coalesce(p_dead, 0)),
          greatest(0, coalesce(p_failed, 0)), left(p_via, 20));
  delete from push_log where created_at < now() - interval '180 days';
  delete from push_tap_seen where day < (now() at time zone 'Asia/Jakarta')::date - 180;
end $$;
revoke all on function push_log_add(int, int, int, int, text) from public, anon, authenticated;
grant execute on function push_log_add(int, int, int, int, text) to service_role;

-- Dipanggil halaman saat pengguna login tiba lewat ketukan notifikasi (?src=push). Tanpa login: diam saja.
create or replace function push_track_tap() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into push_tap_seen(day, user_id) values ((now() at time zone 'Asia/Jakarta')::date, auth.uid())
  on conflict do nothing;
end $$;
revoke all on function push_track_tap() from public, anon;
grant execute on function push_track_tap() to authenticated;
