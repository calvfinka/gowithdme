-- Pemakaian API milik akun yang sedang login (dasbor /developers). Aman diulang.
-- Hanya membaca. Disaring dengan auth.uid(); RLS tabel api_* tidak diubah.
create or replace function public.api_usage_mine()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  dy date := (now() at time zone 'Asia/Jakarta')::date;  -- sama dengan api_authorize
  lq int; used int;
begin
  if uid is null then raise exception 'Harus login.' using errcode = '42501'; end if;
  select max(daily_quota) into lq from api_apps where owner_id = uid and status = 'approved';
  select coalesce(max(n), 0) into used from api_usage_owner_day where owner_id = uid and day = dy;
  return jsonb_build_object(
    'today', dy,
    'quota', case when lq is null then null
             else jsonb_build_object('limit', lq, 'used', least(used, lq), 'remaining', greatest(lq - used, 0)) end,
    'keys', coalesce((
      select jsonb_object_agg(k.id, (
        select jsonb_agg(coalesce(u.n, 0) order by g.i desc)   -- 7 angka, terlama dulu, terakhir = hari ini
          from generate_series(0, 6) as g(i)
          left join api_usage_day u on u.key_id = k.id and u.day = dy - g.i))
        from api_keys k join api_apps a on a.id = k.app_id
       where a.owner_id = uid), '{}'::jsonb));
end $$;

revoke all on function public.api_usage_mine() from public, anon;
grant execute on function public.api_usage_mine() to authenticated;
