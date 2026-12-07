-- SESI 4: Pemberitahuan & sambutan PERMANEN + balasan pengguna (terpisah dari chat antar pengguna yang pesannya hilang 10 menit).
-- Jalankan setelah schema_pesan.sql. Aman diulang (idempotent).
-- ATURAN:
--  * Pengguna baru otomatis mendapat satu pemberitahuan "welcome" (trigger di profiles; bila gagal, pendaftaran TIDAK ikut gagal).
--  * Pemberitahuan tidak kedaluwarsa. Pengguna bisa menandai dibaca atau menutupnya.
--  * Pengguna bisa membalas (maks. 1000 huruf, tanpa tautan/nomor telepon, maks. 10 balasan per hari). Balasan hanya terbaca admin.
--  * Admin membaca balasan lewat admin_notice_replies(), menjawab lewat admin_notice_send(user, ...), dan mengirim pengumuman ke semua pengguna (user = null).

create table if not exists user_notices(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null default 'info' check (kind in ('welcome','info','reply')),
  title_id text not null, title_en text not null,
  body_id text not null, body_en text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz, dismissed_at timestamptz);
create index if not exists user_notices_user on user_notices(user_id, created_at desc);
create unique index if not exists user_notices_one_welcome on user_notices(user_id) where kind='welcome';

create table if not exists notice_replies(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  notice_id uuid references user_notices(id) on delete set null,
  body text not null check (char_length(body) between 1 and 1000),
  status text not null default 'new' check (status in ('new','done')),
  created_at timestamptz not null default now());
create index if not exists notice_replies_status on notice_replies(status, created_at desc);

alter table user_notices enable row level security;
alter table notice_replies enable row level security;
drop policy if exists "notice: milik sendiri" on user_notices;
create policy "notice: milik sendiri" on user_notices for select to authenticated using (user_id=auth.uid());
drop policy if exists "notice: admin baca" on user_notices;
create policy "notice: admin baca" on user_notices for select to authenticated using (is_admin());
drop policy if exists "balasan notice: milik sendiri" on notice_replies;
create policy "balasan notice: milik sendiri" on notice_replies for select to authenticated using (user_id=auth.uid());
drop policy if exists "balasan notice: admin baca" on notice_replies;
create policy "balasan notice: admin baca" on notice_replies for select to authenticated using (is_admin());

-- ---- pengguna ----
create or replace function notice_list() returns table(id uuid, kind text, title_id text, title_en text, body_id text, body_en text, created_at timestamptz, read_at timestamptz)
language sql security definer stable set search_path=public as $$
  select n.id,n.kind,n.title_id,n.title_en,n.body_id,n.body_en,n.created_at,n.read_at
  from user_notices n where n.user_id=auth.uid() and n.dismissed_at is null order by n.created_at desc limit 20 $$;

create or replace function notice_unread() returns int language sql security definer stable set search_path=public as $$
  select count(*)::int from user_notices n where n.user_id=auth.uid() and n.read_at is null and n.dismissed_at is null $$;

create or replace function notice_mark(p_id uuid, p_action text) returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Masuk dulu.'; end if;
  if p_action='read' then
    update user_notices set read_at=coalesce(read_at,now()) where id=p_id and user_id=auth.uid();
  elsif p_action='dismiss' then
    update user_notices set dismissed_at=now(), read_at=coalesce(read_at,now()) where id=p_id and user_id=auth.uid();
  else raise exception 'Aksi tidak dikenal.'; end if;
end $$;

create or replace function notice_reply(p_notice uuid, p_body text) returns uuid language plpgsql security definer set search_path=public as $$
declare txt text:=trim(coalesce(p_body,'')); v uuid;
begin
  perform _chat_guard(null);
  if p_notice is not null and not exists(select 1 from user_notices where id=p_notice and user_id=auth.uid()) then raise exception 'Pemberitahuan tidak ditemukan.'; end if;
  if txt='' or char_length(txt)>1000 then raise exception 'Balasan kosong atau lebih dari 1000 huruf.'; end if;
  if not _forum_clean(txt) then raise exception 'Balasan tidak boleh berisi tautan atau nomor telepon.'; end if;
  if (select count(*) from notice_replies where user_id=auth.uid() and created_at>now()-interval '1 day')>=10 then raise exception 'Maksimal 10 balasan per hari.'; end if;
  insert into notice_replies(user_id,notice_id,body) values(auth.uid(),p_notice,txt) returning id into v;
  return v;
end $$;

-- ---- admin ----
create or replace function admin_notice_replies(p_status text default 'new', p_limit int default 100)
returns table(id uuid, user_id uuid, nickname text, body text, status text, created_at timestamptz, notice_kind text, notice_title text)
language plpgsql security definer stable set search_path=public as $$
begin
  if not is_admin() then raise exception 'Khusus admin.'; end if;
  return query select r.id,r.user_id,p.nickname,r.body,r.status,r.created_at,n.kind,n.title_id
    from notice_replies r join profiles p on p.id=r.user_id left join user_notices n on n.id=r.notice_id
    where (p_status is null or r.status=p_status) order by r.created_at desc limit least(greatest(p_limit,1),500);
end $$;

create or replace function admin_notice_done(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() then raise exception 'Khusus admin.'; end if;
  update notice_replies set status='done' where id=p_id;
end $$;

-- p_user null = kirim ke SEMUA pengguna (pengumuman). p_kind: 'info' atau 'reply' (jawaban admin ke satu pengguna).
create or replace function admin_notice_send(p_user uuid, p_kind text, p_title_id text, p_title_en text, p_body_id text, p_body_en text)
returns int language plpgsql security definer set search_path=public as $$
declare n int;
begin
  if not is_admin() then raise exception 'Khusus admin.'; end if;
  if p_kind not in ('info','reply') then raise exception 'Jenis tidak valid.'; end if;
  if coalesce(trim(p_title_id),'')='' or coalesce(trim(p_title_en),'')='' or coalesce(trim(p_body_id),'')='' or coalesce(trim(p_body_en),'')='' then raise exception 'Judul dan isi (ID dan EN) wajib diisi.'; end if;
  insert into user_notices(user_id,kind,title_id,title_en,body_id,body_en)
    select p.id,p_kind,trim(p_title_id),trim(p_title_en),trim(p_body_id),trim(p_body_en) from profiles p where p_user is null or p.id=p_user;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---- sambutan otomatis untuk akun baru ----
create or replace function notice_welcome_trg() returns trigger language plpgsql security definer set search_path=public as $$
begin
  begin
    insert into user_notices(user_id,kind,title_id,title_en,body_id,body_en) values(new.id,'welcome',
      'Selamat datang di GoWithDME',
      'Welcome to GoWithDME',
      E'Halo, senang kamu bergabung! Tiga langkah awal supaya cepat nyaman:\n1. Pilih kotamu di Profil agar event dan ajakan yang tampil dekat denganmu.\n2. Buka Cari teman bareng untuk gabung ajakan atau buat sendiri.\n3. Coba Alat bantu pendakian sebelum naik gunung.\nAda pertanyaan atau saran? Balas pemberitahuan ini, kami baca.',
      E'Hi, glad you joined! Three quick steps to get started:\n1. Pick your city in Profile so the events and invites you see are close to you.\n2. Open Meet-up invites to join one or create your own.\n3. Try the Hiking tools before you hit the trail.\nQuestions or suggestions? Reply to this notice, we read every one.')
    on conflict do nothing;
  exception when others then null;  -- sambutan tidak boleh sampai menggagalkan pendaftaran
  end;
  return new;
end $$;
drop trigger if exists trg_notice_welcome on profiles;
create trigger trg_notice_welcome after insert on profiles for each row execute function notice_welcome_trg();

-- ---- hak akses: hanya pengguna masuk; trigger tidak bisa dipanggil langsung ----
revoke all on function notice_list(), notice_unread(), notice_mark(uuid,text), notice_reply(uuid,text),
  admin_notice_replies(text,int), admin_notice_done(uuid), admin_notice_send(uuid,text,text,text,text,text) from public, anon;
grant execute on function notice_list(), notice_unread(), notice_mark(uuid,text), notice_reply(uuid,text),
  admin_notice_replies(text,int), admin_notice_done(uuid), admin_notice_send(uuid,text,text,text,text,text) to authenticated;
revoke all on function notice_welcome_trg() from public, anon, authenticated;

-- ---- lencana "belum dibaca" di menu ikut menghitung pemberitahuan ----
create or replace function chat_unread() returns int language sql security definer stable set search_path=public as $$
  select (select count(*)::int from chat_messages m join chat_threads t on t.id=m.thread_id
   where auth.uid() in (t.user_a,t.user_b) and m.sender_id<>auth.uid() and m.read_at is null and m.expires_at>now())
   + (select count(*)::int from user_notices n where n.user_id=auth.uid() and n.read_at is null and n.dismissed_at is null) $$;

-- ---- CARA ADMIN (jalankan di Supabase > SQL Editor) ----
-- Baca balasan baru:        select * from admin_notice_replies('new', 100);
-- Tandai selesai:           select admin_notice_done('<id balasan>');
-- Jawab satu pengguna:      select admin_notice_send('<user_id>','reply','Jawaban dari tim','Reply from the team','Isi jawaban...','Reply text...');
-- Pengumuman ke semua:      select admin_notice_send(null,'info','Judul','Title','Isi...','Body...');
-- Catatan: fungsi admin_* hanya jalan bila dipanggil dari akun admin (is_admin()) lewat situs; di SQL Editor (peran postgres) pakai tabel langsung:
--   select r.id,p.nickname,r.body,r.created_at from notice_replies r join profiles p on p.id=r.user_id where r.status='new' order by r.created_at;
