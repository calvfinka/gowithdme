-- GoWithDME: titik temu ajakan berjenjang (7 Des 2026). SUDAH DITERAPKAN
-- (migrasi "ajakan_titik_temu_berjenjang_20261207"). File baru; schema_keamanan_20261207.sql tidak diubah.
--
-- Aturan tampil di invitations_public:
--   anon                         : kota saja (meeting_point NULL, meeting_area NULL, host_ref NULL)
--   login, belum join / pending  : meeting_area (area umum / kecamatan), meeting_point NULL
--   host, member approved, admin : meeting_point lengkap + meeting_area
-- Admin = has_perm('invitations.moderate') AND admin_gate(), sama dengan kebijakan "admin baca ajakan".
-- Ajakan lama: meeting_area masih kosong, jadi login biasa hanya melihat kota sampai host mengisinya.

alter table public.invitations add column if not exists meeting_area text;
alter table public.invitations drop constraint if exists invitations_meeting_area_len;
alter table public.invitations add constraint invitations_meeting_area_len check (char_length(meeting_area) <= 60);

-- Hak EXECUTE fungsi di dalam view dicek terhadap PEMANGGIL, jadi anon tidak boleh memanggil has_perm langsung.
-- Pembungkus ini hanya mengembalikan true/false untuk pemanggil sendiri.
create or replace function public.inv_detail_ok(p_inv uuid, p_host uuid)
returns boolean language sql stable security definer set search_path to 'public' as $f$
  select auth.uid() is not null and (
    p_host = auth.uid()
    or exists (select 1 from invitation_members mm
               where mm.invitation_id = p_inv and mm.user_id = auth.uid() and mm.status = 'approved')
    or (coalesce(has_perm('invitations.moderate'), false) and coalesce(admin_gate(), false))
  )
$f$;
revoke all on function public.inv_detail_ok(uuid, uuid) from public;
grant execute on function public.inv_detail_ok(uuid, uuid) to anon, authenticated, service_role;

create or replace view public.invitations_public as
 select i.id, i.event_id, (i.host_id = auth.uid()) as is_mine, i.title, i.note,
    case when vis.ok then i.meeting_point else null::text end as meeting_point,
    i.cost_share, i.capacity, i.status, i.created_at,
    p.nickname as host_name, p.verified as host_verified,
    (1 + (select count(*) from invitation_members m
          where m.invitation_id = i.id and m.status = 'approved'::text)) as filled,
    case when auth.uid() is not null then i.host_id else null::uuid end as host_ref,
    coalesce(i.niche,
        case e.category
            when 'konser'::text then 'musik'::text when 'festival'::text then 'musik'::text
            when 'naikgunung'::text then 'petualangan'::text when 'pameran'::text then 'seni'::text
            when 'komedi'::text then 'seni'::text when 'seminar'::text then 'belajar'::text
            when 'meetup'::text then 'sosial'::text else null::text
        end) as niche,
    i.tags,
    case when i.event_id is null then i.reach else 'kota'::text end as reach,
    coalesce(i.city, c.name) as city,
    coalesce(i.when_date, e.event_date) as when_date,
    e.title as event_title, e.slug as event_slug,
    case when auth.uid() is not null then i.meeting_area else null::text end as meeting_area,
    vis.ok as can_see_detail
   from invitations i
     join profiles p on p.id = i.host_id
     left join events e on e.id = i.event_id
     left join cities c on c.id = e.city_id
     cross join lateral (select public.inv_detail_ok(i.id, i.host_id) as ok) vis
  where (i.status = any (array['open'::text, 'full'::text]))
    and (((i.event_id is not null) and (e.status = 'published'::text)
          and (coalesce(e.end_date, e.event_date) >= ((now() at time zone 'Asia/Jakarta'::text))::date))
      or ((i.event_id is null) and (i.when_date >= ((now() at time zone 'Asia/Jakarta'::text))::date)));

comment on view public.invitations_public is 'SECURITY DEFINER disengaja. meeting_point (alamat lengkap) hanya untuk host, member approved, dan admin. Login lain hanya meeting_area (area umum). Anon hanya kota.';

-- RPC: parameter baru p_area (opsional, default null) agar panggilan lama tetap jalan.
-- edit_invitation: p_area null = biarkan area lama; '' = hapus area.
drop function if exists public.create_invitation(uuid, text, text, text, text, integer, text);
drop function if exists public.create_invitation_open(text, text, text, text, integer, text, text, text[], text, text, date);
drop function if exists public.edit_invitation(uuid, text, text, text, text, integer);

create function public.create_invitation(p_event uuid, p_title text, p_note text, p_meet text, p_cost text, p_cap integer, p_wa text, p_area text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare v uuid; w text := regexp_replace(coalesce(p_wa,''),'\D','','g'); ar text := nullif(trim(coalesce(p_area,'')),'');
begin
  if auth.uid() is null then raise exception 'Masuk dulu untuk membuat ajakan.'; end if;
  if not _event_active(p_event) then raise exception 'Event ini sudah selesai atau tidak tersedia.'; end if;
  if (select count(*) from invitations where host_id = auth.uid() and status in ('open','full')) >= 3 then raise exception 'Maksimal 3 ajakan aktif sekaligus.'; end if;
  if ar is not null and (char_length(ar) > 60 or not _forum_clean(ar)) then raise exception 'Area umum maksimal 60 karakter, tanpa tautan atau nomor telepon.'; end if;
  if left(w,1) = '0' then w := '62' || substr(w,2); end if;
  insert into invitations(event_id,host_id,title,note,meeting_point,meeting_area,cost_share,capacity)
    values(p_event,auth.uid(),trim(p_title),nullif(trim(p_note),''),nullif(trim(p_meet),''),ar,nullif(trim(p_cost),''),p_cap) returning id into v;
  insert into invitation_contacts values(v,w);
  return v;
exception when unique_violation then raise exception 'Kamu sudah punya ajakan aktif di event ini.';
end $f$;

create function public.create_invitation_open(p_title text, p_note text, p_meet text, p_cost text, p_cap integer, p_wa text, p_niche text, p_tags text[], p_reach text, p_city text, p_date date, p_area text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare v uuid; w text := regexp_replace(coalesce(p_wa,''),'\D','','g'); t text[]; today date := (now() at time zone 'Asia/Jakarta')::date;
        ar text := nullif(trim(coalesce(p_area,'')),'');
begin
  if auth.uid() is null then raise exception 'Masuk dulu untuk membuat ajakan.'; end if;
  update invitations set status = 'closed' where host_id = auth.uid() and status in ('open','full')
    and ((event_id is null and when_date < today) or (event_id is not null and not _event_active(event_id)));
  if (select count(*) from invitations where host_id = auth.uid() and status in ('open','full')) >= 3 then raise exception 'Maksimal 3 ajakan aktif sekaligus.'; end if;
  if (select count(*) from invitations where host_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then raise exception 'Maksimal 5 ajakan baru per hari.'; end if;
  if not (_forum_clean(coalesce(p_title,'')) and _forum_clean(coalesce(p_note,'')) and _forum_clean(coalesce(p_meet,'')) and _forum_clean(coalesce(p_cost,''))) then
    raise exception 'Jangan taruh tautan atau nomor telepon di teks ajakan. Kontak diisi di kolom WhatsApp.'; end if;
  if ar is not null and (char_length(ar) > 60 or not _forum_clean(ar)) then raise exception 'Area umum maksimal 60 karakter, tanpa tautan atau nomor telepon.'; end if;
  if p_niche is null or not (p_niche = any(_inv_niches())) then raise exception 'Pilih niche ajakan.'; end if;
  select coalesce(array_agg(distinct x),'{}') into t from unnest(coalesce(p_tags,'{}')) x;
  if cardinality(t) > 3 or not (t <@ _inv_tags()) then raise exception 'Maksimal 3 tag dari daftar yang tersedia.'; end if;
  if p_reach is null or p_reach not in ('kota','provinsi','nasional','online') then raise exception 'Pilih jangkauan ajakan.'; end if;
  if p_reach <> 'online' and not exists(select 1 from cities where name = p_city) then raise exception 'Pilih kota dari daftar.'; end if;
  if p_date is null or p_date < today or p_date > today + 60 then raise exception 'Tanggal harus dalam 60 hari ke depan.'; end if;
  if left(w,1) = '0' then w := '62' || substr(w,2); end if;
  insert into invitations(event_id,host_id,title,note,meeting_point,meeting_area,cost_share,capacity,niche,tags,reach,city,when_date)
    values(null,auth.uid(),trim(p_title),nullif(trim(p_note),''),nullif(trim(p_meet),''),ar,nullif(trim(p_cost),''),p_cap,
           p_niche,t,p_reach,case when p_reach = 'online' then null else p_city end,p_date) returning id into v;
  insert into invitation_contacts values(v,w);
  return v;
end $f$;

create function public.edit_invitation(p_inv uuid, p_title text, p_note text, p_meet text, p_cost text, p_cap integer, p_area text default null)
returns void language plpgsql security definer set search_path to 'public' as $f$
declare i invitations; n int; ar text := nullif(trim(coalesce(p_area,'')),'');
begin
  select * into i from invitations where id = p_inv and host_id = auth.uid() for update;
  if i.id is null then raise exception 'Hanya host yang bisa mengedit.'; end if;
  if i.status not in ('open','full') then raise exception 'Ajakan sudah ditutup.'; end if;
  select 1 + count(*) into n from invitation_members where invitation_id = p_inv and status = 'approved';
  if p_cap < n then raise exception 'Kuota tidak boleh di bawah jumlah peserta saat ini (%).', n; end if;
  if ar is not null and (char_length(ar) > 60 or not _forum_clean(ar)) then raise exception 'Area umum maksimal 60 karakter, tanpa tautan atau nomor telepon.'; end if;
  update invitations set title = trim(p_title), note = nullif(trim(p_note),''), meeting_point = nullif(trim(p_meet),''),
    meeting_area = case when p_area is null then meeting_area else ar end,
    cost_share = nullif(trim(p_cost),''), capacity = p_cap, status = case when n >= p_cap then 'full' else 'open' end
  where id = p_inv;
end $f$;

revoke all on function public.create_invitation(uuid, text, text, text, text, integer, text, text) from public, anon;
revoke all on function public.create_invitation_open(text, text, text, text, integer, text, text, text[], text, text, date, text) from public, anon;
revoke all on function public.edit_invitation(uuid, text, text, text, text, integer, text) from public, anon;
grant execute on function public.create_invitation(uuid, text, text, text, text, integer, text, text) to authenticated, service_role;
grant execute on function public.create_invitation_open(text, text, text, text, integer, text, text, text[], text, text, date, text) to authenticated, service_role;
grant execute on function public.edit_invitation(uuid, text, text, text, text, integer, text) to authenticated, service_role;

notify pgrst, 'reload schema';

-- ROLLBACK (darurat): kembalikan view lama (meeting_point terbuka lagi untuk semua) lalu fungsi lama.
-- Definisi view lama ada di supabase/schema_ajakan_luas.sql. Kolom meeting_area boleh dibiarkan.
