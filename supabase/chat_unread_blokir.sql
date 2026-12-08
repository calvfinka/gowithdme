-- SUDAH dijalankan di Supabase (8 Des 2026). Disimpan sebagai catatan. Badge tidak menghitung pesan dari orang yang diblokir.
create or replace function public.chat_unread() returns integer language sql stable security definer set search_path to 'public' as $$
  select (select count(*)::int from chat_messages m join chat_threads t on t.id=m.thread_id
     where auth.uid() in (t.user_a,t.user_b) and m.sender_id<>auth.uid() and m.read_at is null and m.expires_at>now()
       and not exists(select 1 from chat_prefs p where p.user_id=auth.uid() and p.thread_id=t.id and p.muted)
       and not exists(select 1 from chat_blocks b where b.blocker=auth.uid() and b.blocked=m.sender_id))
   + (select count(*)::int from user_notices n where n.user_id=auth.uid() and n.read_at is null and n.dismissed_at is null) $$;
create or replace function public.chat_push_unread_of(p_user uuid) returns integer language sql stable security definer set search_path to 'public' as $$
  select (select count(*)::int from chat_messages m join chat_threads t on t.id=m.thread_id
     where p_user in (t.user_a,t.user_b) and m.sender_id<>p_user and m.read_at is null and m.expires_at>now()
       and not exists(select 1 from chat_prefs p where p.user_id=p_user and p.thread_id=t.id and p.muted)
       and not exists(select 1 from chat_blocks b where b.blocker=p_user and b.blocked=m.sender_id))
   + (select count(*)::int from user_notices n where n.user_id=p_user and n.read_at is null and n.dismissed_at is null) $$;
