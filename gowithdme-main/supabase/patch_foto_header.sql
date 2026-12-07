-- Foto profil + header (cover) pengguna situs utama. Aman dijalankan ulang di Supabase > SQL Editor.
-- Prasyarat: supabase/schema_profil.sql dan patch foto profil (bucket profile-photos + fungsi set_my_avatar) sudah ada. Keduanya sudah ada di database ini.
-- Tidak mengubah policy tabel profiles: avatar_url dan cover_url hanya diubah lewat set_my_avatar() / set_my_cover(), untuk akun sendiri.
-- Batasan "hanya lewat aplikasi (PWA)" ada di tampilan situs; keamanan sebenarnya: folder milik sendiri, batas 1 MB, hanya webp/jpeg.

alter table public.profiles add column if not exists cover_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-covers', 'profile-covers', true, 1048576, array['image/webp','image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "header profil: lihat milik sendiri" on storage.objects;
create policy "header profil: lihat milik sendiri" on storage.objects for select to authenticated
  using (bucket_id = 'profile-covers' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "header profil: unggah milik sendiri" on storage.objects;
create policy "header profil: unggah milik sendiri" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-covers' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "header profil: hapus milik sendiri" on storage.objects;
create policy "header profil: hapus milik sendiri" on storage.objects for delete to authenticated
  using (bucket_id = 'profile-covers' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.set_my_cover(p_url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Silakan masuk dahulu.'; end if;
  if p_url is not null and (p_url !~ '^https://' or
     position('/storage/v1/object/public/profile-covers/' || auth.uid()::text || '/' in p_url) = 0) then
    raise exception 'Alamat header tidak valid.';
  end if;
  update profiles set cover_url = p_url where id = auth.uid();
  if not found then raise exception 'Profil tidak ditemukan.'; end if;
end $$;
revoke all on function public.set_my_cover(text) from public, anon;
grant execute on function public.set_my_cover(text) to authenticated;

-- profile_view: sama dengan schema_profil.sql, ditambah 'cover_url'.
create or replace function profile_view(p_id uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare pr profiles; ex profile_extra; me uuid:=auth.uid(); mine boolean; pub boolean; lg boolean; res jsonb;
begin
  if me is null then raise exception 'Masuk dulu untuk melihat profil.'; end if;
  select * into pr from profiles where id=p_id;
  if not found then return null; end if;
  select * into ex from profile_extra where user_id=p_id;
  mine:=(me=p_id); pub:=coalesce(ex.is_public,true);
  if not mine and pub then
    select log_visits into lg from profile_extra where user_id=me;
    if coalesce(lg,true) then
      insert into profile_visits(profile_id,visitor_id,visited_at) values(p_id,me,now())
      on conflict (profile_id,visitor_id) do update set visited_at=now();
    end if;
    if random()<0.02 then delete from profile_visits where visited_at<now()-interval '90 days'; end if;
  end if;
  res:=jsonb_build_object('id',pr.id,'nickname',pr.nickname,'avatar_url',pr.avatar_url,'cover_url',pr.cover_url,'verified',coalesce(pr.verified,false),'role',pr.role,'joined',pr.created_at,'mine',mine,'is_public',pub);
  if mine or pub then
    res:=res||jsonb_build_object(
      'city',(select c.name from cities c where c.id=pr.city_id),'bio',ex.bio,'interests',to_jsonb(coalesce(ex.interests,'{}'::text[])),'level',ex.hike_level,
      'show_visitors',coalesce(ex.show_visitors,true),
      'stats',jsonb_build_object(
        'posts',(select count(*) from forum_posts f where f.author_id=p_id and f.status='open'),
        'hosted',(select count(*) from invitations i where i.host_id=p_id and i.status<>'cancelled'),
        'joined',(select count(*) from invitation_members m where m.user_id=p_id and m.status='approved')));
  end if;
  return res;
end $$;
revoke all on function profile_view(uuid) from public, anon;
grant execute on function profile_view(uuid) to authenticated;
