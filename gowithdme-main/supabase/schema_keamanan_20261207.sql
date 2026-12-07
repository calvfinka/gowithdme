-- GoWithDME: hardening keamanan Supabase (proyek infobarengan), 7 Des 2026
-- SUDAH DITERAPKAN lewat migrasi "keamanan_cabut_execute_dan_hak_tabel_20261207".
-- Simpan di repo (supabase/) sebagai catatan; aman dijalankan ulang (idempotent).

-- 1. Fungsi internal: bukan untuk API publik (fungsi trigger, cron, helper)
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure::text as sig
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prorettype = 'trigger'::regtype
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;

revoke execute on function public.chat_purge()         from public, anon, authenticated; -- dijalankan cron
revoke execute on function public.acct_probation(uuid) from public, anon, authenticated;
revoke execute on function public.is_staff_user(uuid)  from public, anon, authenticated;

-- 2. Fungsi pemeriksa peran: hanya user login (is_admin tetap publik, dipakai kebijakan tpl_products)
revoke execute on function public.has_perm(text), public.is_owner(), public.is_staff(),
  public.admin_gate(), public.artist_gate_ok(), public.artist_owner_ok() from public, anon;
grant execute on function public.has_perm(text), public.is_owner(), public.is_staff(),
  public.admin_gate(), public.artist_gate_ok(), public.artist_owner_ok() to authenticated, service_role;

-- 3. Pemeriksaan peran pada statistik blog (sebelumnya bisa dipanggil user login mana pun)
create or replace function public.blog_traffic_admin()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not (coalesce(public.is_staff(), false) or coalesce(public.is_admin(), false)) then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;
  return (
    with t as (select (now() at time zone 'Asia/Jakarta')::date d)
    select coalesce(jsonb_agg(jsonb_build_object(
      'k', s.post_key, 'v', s.views,
      'd', coalesce((select jsonb_object_agg(x.day::text, x.n)
                     from (select l.day, count(*) n from blog_view_log l
                           where l.post_key = s.post_key and l.day >= (select d from t) - 6
                           group by l.day) x), '{}'::jsonb))), '[]'::jsonb)
    from blog_stats s);
end $f$;

create or replace function public.blog_traffic_daily_admin()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not (coalesce(public.is_staff(), false) or coalesce(public.is_admin(), false)) then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_object_agg(x.day::text, x.n), '{}'::jsonb)
    from (select l.day, count(*) n from blog_view_log l
          where l.day >= (now() at time zone 'Asia/Jakarta')::date - 6 group by l.day) x);
end $f$;

-- 4. Hak tabel: TRUNCATE/REFERENCES/TRIGGER dicabut; tulis anon dicabut kecuali ada kebijakan tulis anon/public
do $$
declare r record;
begin
  for r in select c.oid::regclass as t, c.relname
           from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
  loop
    execute format('revoke truncate, references, trigger on %s from anon, authenticated', r.t);
    if not exists (
      select 1 from pg_policies p
      where p.schemaname = 'public' and p.tablename = r.relname
        and p.cmd in ('INSERT','UPDATE','DELETE','ALL')
        and p.roles && array['anon','public']::name[]
        and coalesce(p.qual, '') <> 'false'
    ) then
      execute format('revoke insert, update, delete on %s from anon', r.t);
    end if;
  end loop;
end $$;

-- 5. Tabel cadangan: tutup akses API
do $$
declare t text;
begin
  foreach t in array array['public.profiles_cadangan_20261122','public.blog_posts_backup_20261206','arsip.events_backup_1126']
  loop
    if to_regclass(t) is not null then
      execute format('revoke all on table %s from public, anon, authenticated', t);
    end if;
  end loop;
end $$;

-- 6. View SECURITY DEFINER yang disengaja (tabel dasarnya tertutup RLS, view hanya membuka kolom aman)
comment on view public.invitations_public is 'SECURITY DEFINER disengaja: proyeksi publik ajakan. Jangan tambah kolom pribadi (WA, host_id mentah).';
comment on view public.forum_posts_public is 'SECURITY DEFINER disengaja: proyeksi publik. author_ref hanya untuk user login.';
comment on view public.forum_replies_public is 'SECURITY DEFINER disengaja: proyeksi publik. author_ref hanya untuk user login.';
comment on view public.artist_reviews_public is 'SECURITY DEFINER disengaja: proyeksi publik. catatan_admin dan user_id mentah tidak dibuka.';
comment on view public.blog_comments_public is 'SECURITY DEFINER disengaja: proyeksi publik. Kolom vid tidak dibuka.';

-- ============ MENUNGGU KONFIRMASI (jangan dijalankan otomatis) ============
-- drop table public.profiles_cadangan_20261122;   -- 5 baris
-- drop table public.blog_posts_backup_20261206;   -- 10 baris
-- drop table arsip.events_backup_1126;

-- ============ ROLLBACK (jika ada yang rusak) ============
-- grant execute on function public.chat_purge(), public.acct_probation(uuid), public.is_staff_user(uuid) to anon, authenticated;
-- grant execute on function public.has_perm(text), public.is_owner(), public.is_staff(), public.admin_gate(),
--   public.artist_gate_ok(), public.artist_owner_ok() to anon;
