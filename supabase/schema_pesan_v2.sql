-- PESAN v2: balas pesan, reaksi, tarik pesan, sematkan/bisukan/arsipkan percakapan, cari pengguna, tandai semua dibaca.
-- Jalankan SETELAH schema_pesan.sql. Aman diulang. TIDAK mengubah chat_purge, trigger, atau jadwal cron yang sudah ada.
-- Aturan lama tetap: pesan hilang 10 menit, lampiran maks 5 MB, tanpa tautan/nomor telepon.

alter table chat_messages add column if not exists reply_to uuid references chat_messages(id) on delete set null;

create table if not exists chat_reactions(
  message_id uuid not null references chat_messages(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  emoji text not null check (char_length(emoji)<=8),
  created_at timestamptz not null default now(),
  primary key(message_id,user_id));
create table if not exists chat_prefs(
  user_id uuid not null references profiles(id) on delete cascade,
  thread_id uuid not null references chat_threads(id) on delete cascade,
  pinned boolean not null default false, muted boolean not null default false, archived boolean not null default false,
  primary key(user_id,thread_id));
alter table chat_reactions enable row level security; alter table chat_prefs enable row level security;
drop policy if exists "reaksi: peserta" on chat_reactions;
create policy "reaksi: peserta" on chat_reactions for select to authenticated using (
  exists(select 1 from chat_messages m join chat_threads t on t.id=m.thread_id where m.id=message_id and m.expires_at>now() and auth.uid() in (t.user_a,t.user_b)));
drop policy if exists "pref: milik sendiri" on chat_prefs;
create policy "pref: milik sendiri" on chat_prefs for select to authenticated using (user_id=auth.uid());

-- Kirim: tambah balasan (p_reply). Logika lama dipertahankan; pengirim tidak lagi memunculkan percakapan di arsip penerima yang tidak membisukan.
drop function if exists chat_send(uuid,text,text,text,int,int);
create or replace function chat_send(p_thread uuid,p_kind text,p_body text,p_path text,p_size int,p_dur int,p_reply uuid default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare t chat_threads; o uuid; v uuid; rp uuid; txt text:=trim(coalesce(p_body,''));
begin
  select * into t from chat_threads where id=p_thread and auth.uid() in (user_a,user_b);
  if t.id is null then raise exception 'Percakapan tidak ditemukan.'; end if;
  o:=case when t.user_a=auth.uid() then t.user_b else t.user_a end;
  perform _chat_guard(o);
  if (select count(*) from chat_messages where sender_id=auth.uid() and created_at>now()-interval '1 minute')>=20 then raise exception 'Terlalu cepat. Tunggu sebentar.'; end if;
  if p_kind='text' then
    if txt='' or char_length(txt)>1000 then raise exception 'Pesan kosong atau lebih dari 1000 huruf.'; end if;
    if not _forum_clean(txt) then raise exception 'Pesan tidak boleh berisi tautan atau nomor telepon.'; end if;
  else
    if t.status<>'accepted' then raise exception 'Lampiran baru bisa dikirim setelah permintaan pesan diterima.'; end if;
    if p_kind not in ('image','voice') or p_path is null or p_path not like p_thread::text||'/'||auth.uid()::text||'/%' then raise exception 'Lampiran tidak valid.'; end if;
    if coalesce(p_size,0)<=0 or p_size>5242880 then raise exception 'Lampiran maksimal 5 MB.'; end if;
    if p_kind='voice' and (coalesce(p_dur,0)<=0 or p_dur>120) then raise exception 'Voice note maksimal 120 detik.'; end if;
  end if;
  if t.status='request' then
    if t.started_by=auth.uid() then
      if t.first_sent then raise exception 'Tunggu balasan sebelum mengirim pesan lagi.'; end if;
      update chat_threads set first_sent=true where id=t.id;
    else update chat_threads set status='accepted' where id=t.id; end if;
  end if;
  if p_reply is not null then select id into rp from chat_messages where id=p_reply and thread_id=p_thread and expires_at>now(); end if;
  insert into chat_messages(thread_id,sender_id,kind,body,file_path,file_size,duration_s,reply_to)
   values(p_thread,auth.uid(),p_kind,case when p_kind='text' then txt end,case when p_kind<>'text' then p_path end,case when p_kind<>'text' then p_size end,case when p_kind='voice' then p_dur end,rp) returning id into v;
  update chat_threads set last_at=now() where id=t.id;
  update chat_prefs set archived=false where user_id=o and thread_id=t.id and archived and not muted;
  return v;
end $$;

-- Tarik pesan sendiri: langsung hilang untuk kedua pihak (lampiran ikut dibersihkan oleh chat_purge yang sudah ada).
create or replace function chat_unsend(p_msg uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Masuk dulu.'; end if;
  update chat_messages set expires_at=now() where id=p_msg and sender_id=auth.uid() and expires_at>now();
end $$;

-- Reaksi: ketuk emoji yang sama = cabut, emoji lain = ganti.
create or replace function chat_react(p_msg uuid,p_emoji text) returns void language plpgsql security definer set search_path=public as $$
declare o uuid; cur text;
begin
  if auth.uid() is null then raise exception 'Masuk dulu.'; end if;
  if p_emoji not in ('👍','❤️','😂','😮','😢','🙏') then raise exception 'Reaksi tidak valid.'; end if;
  select case when t.user_a=auth.uid() then t.user_b else t.user_a end into o from chat_messages m join chat_threads t on t.id=m.thread_id
   where m.id=p_msg and m.expires_at>now() and auth.uid() in (t.user_a,t.user_b);
  if o is null then raise exception 'Pesan tidak ditemukan atau sudah hilang.'; end if;
  perform _chat_guard(o);
  select emoji into cur from chat_reactions where message_id=p_msg and user_id=auth.uid();
  if cur=p_emoji then delete from chat_reactions where message_id=p_msg and user_id=auth.uid();
  else insert into chat_reactions(message_id,user_id,emoji) values(p_msg,auth.uid(),p_emoji)
       on conflict(message_id,user_id) do update set emoji=excluded.emoji,created_at=now(); end if;
end $$;
create or replace function chat_reactions_of(p_thread uuid) returns table(message_id uuid,emoji text,n int,mine boolean)
language sql security definer stable set search_path=public as $$
  select r.message_id,r.emoji,count(*)::int,bool_or(r.user_id=auth.uid())
   from chat_reactions r join chat_messages m on m.id=r.message_id join chat_threads t on t.id=m.thread_id
   where m.thread_id=p_thread and m.expires_at>now() and auth.uid() in (t.user_a,t.user_b)
   group by r.message_id,r.emoji $$;

-- Sematkan / bisukan / arsipkan (null = biarkan). Per pengguna, tidak terlihat oleh lawan bicara.
create or replace function chat_pref(p_thread uuid,p_pinned boolean default null,p_muted boolean default null,p_archived boolean default null) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not exists(select 1 from chat_threads where id=p_thread and auth.uid() in (user_a,user_b)) then raise exception 'Percakapan tidak ditemukan.'; end if;
  insert into chat_prefs(user_id,thread_id,pinned,muted,archived) values(auth.uid(),p_thread,coalesce(p_pinned,false),coalesce(p_muted,false),coalesce(p_archived,false))
  on conflict(user_id,thread_id) do update set pinned=coalesce(p_pinned,chat_prefs.pinned),muted=coalesce(p_muted,chat_prefs.muted),archived=coalesce(p_archived,chat_prefs.archived);
end $$;

create or replace function chat_mark_all_read() returns void language sql security definer set search_path=public as $$
  update chat_messages m set read_at=now() from chat_threads t
   where t.id=m.thread_id and auth.uid() in (t.user_a,t.user_b) and m.sender_id<>auth.uid() and m.read_at is null and m.expires_at>now() $$;

-- Cari pengguna untuk memulai percakapan (min. 2 huruf, maks. 8 hasil, tanpa diri sendiri dan yang saling blokir).
create or replace function chat_find_users(p_q text) returns table(id uuid,nickname text,avatar_url text,verified boolean)
language plpgsql security definer stable set search_path=public as $$
declare q text:=trim(coalesce(p_q,''));
begin
  if auth.uid() is null or char_length(q)<2 then return; end if;
  q:=replace(replace(replace(left(q,40),'\','\\'),'%','\%'),'_','\_');
  return query select p.id,p.nickname,p.avatar_url,coalesce(p.verified,false) from profiles p
   where p.id<>auth.uid() and p.nickname ilike '%'||q||'%'
     and not exists(select 1 from chat_blocks b where (b.blocker=auth.uid() and b.blocked=p.id) or (b.blocker=p.id and b.blocked=auth.uid()))
   order by (p.nickname ilike q||'%') desc,p.nickname limit 8;
end $$;

-- Kotak masuk v2: tambah pinned/muted/archived, pengirim pesan terakhir, status baca, dan waktu pesan terakhir.
drop function if exists chat_inbox();
create or replace function chat_inbox() returns table(thread_id uuid,other_id uuid,nickname text,avatar_url text,verified boolean,status text,started_by uuid,last_at timestamptz,unread int,last_kind text,last_body text,blocked boolean,pinned boolean,muted boolean,archived boolean,last_mine boolean,last_read boolean,last_msg_at timestamptz)
language sql security definer stable set search_path=public as $$
  select t.id,o.id,o.nickname,o.avatar_url,o.verified,t.status,t.started_by,t.last_at,
   (select count(*)::int from chat_messages m where m.thread_id=t.id and m.sender_id<>auth.uid() and m.read_at is null and m.expires_at>now()),
   lm.kind,lm.body,exists(select 1 from chat_blocks b where b.blocker=auth.uid() and b.blocked=o.id),
   coalesce(pf.pinned,false),coalesce(pf.muted,false),coalesce(pf.archived,false),
   coalesce(lm.sender_id=auth.uid(),false),coalesce(lm.read_at is not null,false),lm.created_at
  from chat_threads t join profiles o on o.id=case when t.user_a=auth.uid() then t.user_b else t.user_a end
  left join lateral (select kind,body,sender_id,read_at,created_at from chat_messages m where m.thread_id=t.id and m.expires_at>now() order by created_at desc limit 1) lm on true
  left join chat_prefs pf on pf.thread_id=t.id and pf.user_id=auth.uid()
  where auth.uid() in (t.user_a,t.user_b)
  order by coalesce(pf.pinned,false) desc,t.last_at desc $$;

-- Lencana belum dibaca: percakapan yang dibisukan tidak dihitung. Bagian user_notices dipertahankan seperti di database.
create or replace function chat_unread() returns int language sql security definer stable set search_path=public as $$
  select (select count(*)::int from chat_messages m join chat_threads t on t.id=m.thread_id
   where auth.uid() in (t.user_a,t.user_b) and m.sender_id<>auth.uid() and m.read_at is null and m.expires_at>now()
     and not exists(select 1 from chat_prefs p where p.user_id=auth.uid() and p.thread_id=t.id and p.muted))
   + (select count(*)::int from user_notices n where n.user_id=auth.uid() and n.read_at is null and n.dismissed_at is null) $$;

revoke all on function chat_send,chat_unsend,chat_react,chat_reactions_of,chat_pref,chat_mark_all_read,chat_find_users,chat_inbox,chat_unread from public,anon;
grant execute on function chat_send,chat_unsend,chat_react,chat_reactions_of,chat_pref,chat_mark_all_read,chat_find_users,chat_inbox,chat_unread to authenticated;
