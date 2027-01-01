-- Paket API: trial 14 hari, lalu berbayar. Aman diulang. Kuota berlaku per akun (owner), seperti api_authorize sekarang.
create table if not exists api_plans (
  code text primary key, price_idr bigint not null check (price_idr >= 0), days int not null,
  rate_per_min int not null, daily_quota int not null
);
insert into api_plans values ('trial',0,14,30,100), ('basic',25000,30,60,2000), ('pro',79000,30,120,10000)
on conflict (code) do nothing;

create table if not exists api_subscriptions (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null, expires_at timestamptz not null,
  rate_per_min int not null, daily_quota int not null, updated_at timestamptz not null default now()
);
create table if not exists api_orders (
  order_code text primary key, owner_id uuid not null references auth.users(id) on delete cascade,
  plan text not null references api_plans(code), amount_idr bigint not null,
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  created_at timestamptz not null default now(), paid_at timestamptz
);
alter table api_plans enable row level security;
alter table api_subscriptions enable row level security;
alter table api_orders enable row level security;
revoke all on api_plans, api_subscriptions, api_orders from anon, authenticated;
grant select on api_plans to anon, authenticated;
grant select on api_subscriptions, api_orders to authenticated;
drop policy if exists api_plans_sel on api_plans;
create policy api_plans_sel on api_plans for select using (true);
drop policy if exists api_sub_sel on api_subscriptions;
create policy api_sub_sel on api_subscriptions for select to authenticated using (owner_id = auth.uid() or is_owner());
drop policy if exists api_ord_sel on api_orders;
create policy api_ord_sel on api_orders for select to authenticated using (owner_id = auth.uid() or is_owner());

-- Pengguna lama: masa tenggang 30 hari dengan batas yang sekarang.
insert into api_subscriptions(owner_id, plan, expires_at, rate_per_min, daily_quota)
select owner_id, 'legacy', now() + interval '30 days', max(rate_per_min), max(daily_quota)
from api_apps where status = 'approved' group by owner_id
on conflict (owner_id) do nothing;

-- Trial otomatis saat aplikasi pertama disetujui (sekali per akun).
create or replace function api_trial_start() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' then
    insert into api_subscriptions(owner_id, plan, expires_at, rate_per_min, daily_quota)
    select new.owner_id, code, now() + make_interval(days => days), rate_per_min, daily_quota from api_plans where code = 'trial'
    on conflict (owner_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists api_trial_start on api_apps;
create trigger api_trial_start after insert or update of status on api_apps for each row execute function api_trial_start();

create or replace function api_order_create(p_plan text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); p api_plans; c text;
begin
  if uid is null then raise exception 'Masuk dulu.' using errcode = '28000'; end if;
  select * into p from api_plans where code = p_plan and price_idr > 0;
  if not found then raise exception 'Paket tidak dikenal.' using errcode = '22023'; end if;
  if not exists (select 1 from api_apps where owner_id = uid and status = 'approved') then
    raise exception 'Aplikasi belum disetujui.' using errcode = '42501'; end if;
  if (select count(*) from api_orders where owner_id = uid and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Terlalu banyak order, coba lagi nanti.' using errcode = '53400'; end if;
  c := 'GWDAPI-' || upper(encode(gen_random_bytes(8), 'hex'));
  insert into api_orders(order_code, owner_id, plan, amount_idr) values (c, uid, p.code, p.price_idr);
  return jsonb_build_object('code', c, 'amount', p.price_idr);
end $$;

-- Dipanggil webhook Midtrans (service_role). Notifikasi berulang tidak menambah masa aktif dua kali.
create or replace function api_order_record(p_code text, p_status text, p_paid_idr bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare o api_orders; p api_plans;
begin
  select * into o from api_orders where order_code = p_code for update;
  if not found or o.status = 'paid' or p_status not in ('pending','paid','failed') then return false; end if;
  if p_status = 'paid' and p_paid_idr is distinct from o.amount_idr then return false; end if;
  update api_orders set status = p_status, paid_at = case when p_status = 'paid' then now() end where order_code = p_code;
  if p_status = 'paid' then
    select * into p from api_plans where code = o.plan;
    insert into api_subscriptions as s (owner_id, plan, expires_at, rate_per_min, daily_quota)
    values (o.owner_id, p.code, now() + make_interval(days => p.days), p.rate_per_min, p.daily_quota)
    on conflict (owner_id) do update set
      expires_at = case when s.plan = excluded.plan then greatest(s.expires_at, now()) + make_interval(days => p.days) else excluded.expires_at end,
      plan = excluded.plan, rate_per_min = excluded.rate_per_min, daily_quota = excluded.daily_quota, updated_at = now();
  end if;
  return true;
end $$;
revoke all on function api_order_create(text), api_order_record(text,text,bigint), api_trial_start() from public, anon, authenticated;
grant execute on function api_order_create(text) to authenticated;
grant execute on function api_order_record(text,text,bigint) to service_role;

-- api_authorize: sama seperti sekarang, batas diambil dari paket aktif.
create or replace function api_authorize(p_hash text, p_scope text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k api_keys; a api_apps; s api_subscriptions; m int; d int;
  bk timestamptz := date_trunc('minute', now()); dy date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select * into k from api_keys where key_hash = p_hash;
  if not found or k.revoked_at is not null or (k.expires_at is not null and k.expires_at <= now()) then
    return jsonb_build_object('ok', false, 'code', 401, 'reason', 'invalid_key');
  end if;
  select * into a from api_apps where id = k.app_id;
  if a.status <> 'approved' then return jsonb_build_object('ok', false, 'code', 403, 'reason', 'app_not_active'); end if;
  if p_scope <> all (a.scopes) then return jsonb_build_object('ok', false, 'code', 403, 'reason', 'scope_denied'); end if;
  select * into s from api_subscriptions where owner_id = a.owner_id;
  if not found or s.expires_at <= now() then return jsonb_build_object('ok', false, 'code', 402, 'reason', 'plan_expired'); end if;

  insert into api_usage_owner_min(owner_id, bucket, n) values (a.owner_id, bk, 1)
    on conflict (owner_id, bucket) do update set n = api_usage_owner_min.n + 1 returning n into m;
  if m > s.rate_per_min then
    return jsonb_build_object('ok', false, 'code', 429, 'reason', 'rate_limited', 'limit', s.rate_per_min, 'remaining', 0,
      'retry_after', 60 - floor(extract(second from now()))::int);
  end if;
  insert into api_usage_owner_day(owner_id, day, n) values (a.owner_id, dy, 1)
    on conflict (owner_id, day) do update set n = api_usage_owner_day.n + 1 returning n into d;
  if d > s.daily_quota then
    return jsonb_build_object('ok', false, 'code', 429, 'reason', 'daily_quota', 'limit', s.daily_quota, 'remaining', 0);
  end if;
  insert into api_usage_day(key_id, day, n) values (k.id, dy, 1) on conflict (key_id, day) do update set n = api_usage_day.n + 1;
  update api_keys set last_used_at = now() where id = k.id and (last_used_at is null or last_used_at < now() - interval '5 minutes');
  return jsonb_build_object('ok', true, 'app', a.name, 'limit', s.rate_per_min, 'remaining', greatest(s.rate_per_min - m, 0),
    'daily_remaining', greatest(s.daily_quota - d, 0));
end $$;

-- Kuota di dasbor mengikuti paket aktif.
create or replace function public.api_usage_mine() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); dy date := (now() at time zone 'Asia/Jakarta')::date; lq int; used int;
begin
  if uid is null then raise exception 'Harus login.' using errcode = '42501'; end if;
  select case when expires_at > now() then daily_quota else 0 end into lq from api_subscriptions where owner_id = uid;
  select coalesce(max(n), 0) into used from api_usage_owner_day where owner_id = uid and day = dy;
  return jsonb_build_object('today', dy,
    'quota', case when lq is null then null else jsonb_build_object('limit', lq, 'used', least(used, lq), 'remaining', greatest(lq - used, 0)) end,
    'keys', coalesce((select jsonb_object_agg(k.id, (select jsonb_agg(coalesce(u.n, 0) order by g.i desc)
        from generate_series(0, 6) as g(i) left join api_usage_day u on u.key_id = k.id and u.day = dy - g.i))
      from api_keys k join api_apps a on a.id = k.app_id where a.owner_id = uid), '{}'::jsonb));
end $$;
revoke all on function public.api_usage_mine() from public, anon;
grant execute on function public.api_usage_mine() to authenticated;
