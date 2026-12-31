-- RSVP = event_interests. Sudah diterapkan ke proyek infobarengan (migrasi rsvp_dashboard_stats). Aman diulang.
create or replace function public.my_event_rsvp_stats()
returns table(event_id uuid, total int, cities jsonb)
language sql stable security definer set search_path = public
as $$
  with mine as (
    select s.event_id from event_submissions s where s.user_id = auth.uid()
  ),
  per_kota as (
    select m.event_id, c.name as kota, count(*) as n
    from mine m
    join event_interests i on i.event_id = m.event_id
    join profiles p on p.id = i.user_id
    left join cities c on c.id = p.city_id
    group by m.event_id, c.name
  ),
  label as (
    select k.event_id,
           case when k.kota is null or k.n < 3 then 'Lainnya' else k.kota end as kota,
           sum(k.n)::int as n
    from per_kota k group by 1, 2
  )
  select m.event_id, coalesce(sum(l.n), 0)::int,
         coalesce(jsonb_agg(jsonb_build_object('kota', l.kota, 'jumlah', l.n)
                    order by (l.kota = 'Lainnya'), l.n desc, l.kota)
                    filter (where l.kota is not null), '[]'::jsonb)
  from mine m left join label l on l.event_id = m.event_id
  group by m.event_id
$$;
revoke all on function public.my_event_rsvp_stats() from public, anon;
grant execute on function public.my_event_rsvp_stats() to authenticated;

create or replace function public.set_interest(p_event uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Masuk dulu.'; end if;
  if not p_on then
    delete from event_interests where event_id = p_event and user_id = auth.uid();
    return;
  end if;
  if not _event_active(p_event) then raise exception 'Event ini sudah selesai atau tidak tersedia.'; end if;
  if (select count(*) from event_interests i join events e on e.id = i.event_id
       where i.user_id = auth.uid() and i.event_id <> p_event
         and coalesce(e.end_date, e.event_date) >= (now() at time zone 'Asia/Jakarta')::date) >= 20 then
    raise exception 'Maksimal 20 event yang bisa kamu tandai.';
  end if;
  insert into event_interests(event_id, user_id) values (p_event, auth.uid()) on conflict do nothing;
end
$$;
