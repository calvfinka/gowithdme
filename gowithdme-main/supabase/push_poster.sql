-- Poster besar di notifikasi push: push_digest_due ikut mengirim alamat poster ('poster') tiap event.
-- Aman dijalankan ulang. Jalankan di Supabase > SQL Editor SETELAH schema_push.sql. Izin (hanya service_role) tidak berubah.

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
   order by s.id
   limit greatest(1, least(coalesce(p_limit, 500), 2000));
$$;
revoke all on function push_digest_due(int) from public, anon, authenticated;
grant execute on function push_digest_due(int) to service_role;
