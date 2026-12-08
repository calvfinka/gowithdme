-- PESAN v3: kirim ulang aman (idempoten) + reaksi realtime.
-- Jalankan SETELAH schema_pesan_v2.sql. Aman diulang. Aturan lama (10 menit, 5 MB, tanpa tautan/nomor) tidak berubah.
-- Kunci chat (PIN/sandi/sidik jari) disimpan di perangkat, tidak butuh SQL.

-- 1) client_id: id yang dibuat browser untuk tiap pesan. Bila "kirim ulang" dan pesan pertama ternyata sudah masuk,
--    server mengembalikan pesan yang sama, bukan membuat pesan dobel.
alter table chat_messages add column if not exists client_id uuid;
create unique index if not exists chat_messages_client_uq on chat_messages(sender_id,client_id) where client_id is not null;

drop function if exists chat_send(uuid,text,text,text,int,int,uuid);
create or replace function chat_send(p_thread uuid,p_kind text,p_body text,p_path text,p_size int,p_dur int,p_reply uuid default null,p_client uuid default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare t chat_threads; o uuid; v uuid; rp uuid; txt text:=trim(coalesce(p_body,''));
begin
  select * into t from chat_threads where id=p_thread and auth.uid() in (user_a,user_b);
  if t.id is null then raise exception 'Percakapan tidak ditemukan.'; end if;
  if p_client is not null then
    select id into v from chat_messages where sender_id=auth.uid() and client_id=p_client and thread_id=p_thread;
    if v is not null then return v; end if;
  end if;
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
  begin
    insert into chat_messages(thread_id,sender_id,kind,body,file_path,file_size,duration_s,reply_to,client_id)
     values(p_thread,auth.uid(),p_kind,case when p_kind='text' then txt end,case when p_kind<>'text' then p_path end,case when p_kind<>'text' then p_size end,case when p_kind='voice' then p_dur end,rp,p_client) returning id into v;
  exception when unique_violation then
    select id into v from chat_messages where sender_id=auth.uid() and client_id=p_client;
    return v;
  end;
  update chat_threads set last_at=now() where id=t.id;
  update chat_prefs set archived=false where user_id=o and thread_id=t.id and archived and not muted;
  return v;
end $$;
revoke all on function chat_send(uuid,text,text,text,int,int,uuid,uuid) from public,anon;
grant execute on function chat_send(uuid,text,text,text,int,int,uuid,uuid) to authenticated;

-- 2) Reaksi ikut realtime (pesan sudah realtime sejak schema_pesan.sql). Hanya INSERT/UPDATE yang didengar browser.
do $$ begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chat_reactions') then
    alter publication supabase_realtime add table chat_reactions;
  end if;
end $$;
