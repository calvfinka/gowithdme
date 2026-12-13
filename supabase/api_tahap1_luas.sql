-- Perluasan baca: filter baru untuk event dan daftar pilihan. api_events_v1 TIDAK diubah. Aman diulang.
create or replace function api_events_v2(p_limit int default 50, p_offset int default 0, p_city text default null,
  p_category text default null, p_from date default null, p_slug text default null, p_q text default null,
  p_genre text default null, p_province text default null, p_to date default null, p_mountain text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with src as (
    select e.*, c.name as city_name from events e
      left join cities c on c.id = e.city_id left join provinces pr on pr.id = c.province_id
    where e.status = 'published' and not coalesce(e.is_community, false) and e.slug is not null
      and (p_slug is null or e.slug = p_slug)
      and (p_city is null or lower(c.name) = lower(p_city) or c.slug = lower(p_city))
      and (p_province is null or lower(pr.name) = lower(p_province))
      and (p_category is null or e.category = p_category)
      and (p_genre is null or lower(e.genre) = lower(p_genre))
      and (p_mountain is null or lower(e.mountain) = lower(p_mountain))
      and (p_from is null or coalesce(e.end_date, e.event_date) >= p_from)
      and (p_to is null or e.event_date <= p_to)
      and (p_q is null or strpos(lower(concat_ws(' ', e.title, e.venue, e.lineup)), lower(p_q)) > 0)
  ), page as (
    select * from src order by event_date, slug limit least(greatest(p_limit,1),100) offset greatest(p_offset,0)
  )
  select jsonb_build_object(
    'total', (select count(*) from src),
    'data', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'slug', slug, 'title', title, 'title_en', title_en, 'category', category, 'genre', genre,
      'city', city_name, 'venue', venue, 'event_date', event_date, 'end_date', end_date, 'price_label', price_label,
      'description', description, 'description_en', description_en, 'lineup', lineup, 'organizer', organizer,
      'ticket_url', ticket_url, 'mountain', mountain, 'altitude_mdpl', altitude_mdpl, 'difficulty', difficulty,
      'duration', duration, 'url', 'https://gowithdme.com/id/e/' || slug, 'url_en', 'https://gowithdme.com/en/e/' || slug)
      order by event_date, slug) from page), '[]'::jsonb)) $$;

create or replace function api_list_v1(p_kind text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'events', n) order by name), '[]'::jsonb) from (
    select case p_kind when 'cities' then c.name when 'provinces' then pr.name
                       when 'categories' then e.category when 'genres' then e.genre end as name, count(*) as n
      from events e left join cities c on c.id = e.city_id left join provinces pr on pr.id = c.province_id
     where e.status = 'published' and not coalesce(e.is_community, false) and e.slug is not null
     group by 1) x where name is not null and name <> '' $$;

revoke all on function api_events_v2(int,int,text,text,date,text,text,text,text,date,text), api_list_v1(text) from public, anon, authenticated;
grant execute on function api_events_v2(int,int,text,text,date,text,text,text,text,date,text), api_list_v1(text) to service_role;
