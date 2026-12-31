-- Nama kunci API (dasbor /developers). Aman diulang. Policy RLS tidak diubah.
alter table public.api_keys add column if not exists name text;
alter table public.api_keys drop constraint if exists api_keys_name_len;
alter table public.api_keys add constraint api_keys_name_len check (name is null or char_length(name) <= 40);

-- api_keys memakai izin baca per kolom (key_hash sengaja tidak dibuka), jadi kolom baru perlu diizinkan.
grant select (name) on public.api_keys to authenticated;

-- Satu-satunya cara mengubah nama: hanya pemilik aplikasi dari kunci itu. Nama kosong = hapus nama.
create or replace function public.api_key_rename(p_key uuid, p_name text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v text := nullif(btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]+', ' ', 'g')), '');
begin
  if auth.uid() is null then raise exception 'Harus login.' using errcode = '42501'; end if;
  if char_length(v) > 40 then raise exception 'Nama kunci maksimal 40 karakter.' using errcode = '22023'; end if;
  update api_keys k set name = v
   where k.id = p_key
     and exists (select 1 from api_apps a where a.id = k.app_id and a.owner_id = auth.uid());
  return found;
end $$;

revoke all on function public.api_key_rename(uuid, text) from public, anon;
grant execute on function public.api_key_rename(uuid, text) to authenticated;
