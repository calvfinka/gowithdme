-- Formulir Ajukan > open trip gunung versi lengkap (jenis trip, paket & harga, jadwal, include/exclude, rundown).
-- Perubahan terhadap submit_event sebelumnya (hanya dua):
--   1) deskripsi open trip boleh sampai 4000 karakter (jenis lain tetap 2000) karena deskripsi trip kini disusun dari beberapa bagian;
--   2) menerima p->>'rundown' (open trip saja): satu slot per baris "Hari | Jam | Acara", maks 40 baris; baris rusak dibuang.
-- Aman dijalankan berulang (create or replace; izin eksekusi fungsi tidak berubah).
create or replace function public.submit_event(p jsonb) returns uuid
language plpgsql security definer set search_path to 'public' as $function$
declare
  uid uuid:=auth.uid(); v uuid;
  t text:=trim(coalesce(p->>'title',''));
  cat text:=p->>'category';
  cid int:=nullif(p->>'city_id','')::int;
  d date:=nullif(p->>'event_date','')::date;
  d2 date:=nullif(p->>'end_date','')::date;
  today date:=(now() at time zone 'Asia/Jakarta')::date;
  pu text:=nullif(trim(coalesce(p->>'poster_url','')),'');
  tk text:=nullif(trim(coalesce(p->>'ticket_url','')),'');
  ig text:=nullif(regexp_replace(trim(coalesce(p->>'source_ig','')),'^@',''),'');
  ds text:=nullif(trim(coalesce(p->>'description','')),'');
  mt text:=nullif(trim(coalesce(p->>'mountain','')),'');
  dif text:=nullif(p->>'difficulty','');
  alt int:=nullif(p->>'altitude_mdpl','')::int;
  q int:=nullif(p->>'quota','')::int;
  wa text:=regexp_replace(coalesce(p->>'contact_wa',''),'\D','','g');
  rd text;
  sl text;
begin
  if uid is null then raise exception 'Masuk dulu untuk mengajukan.'; end if;
  if cat is null or cat not in ('konser','pameran','naikgunung') then raise exception 'Jenis event tidak dikenal.'; end if;
  if char_length(t) not between 5 and 120 then raise exception 'Judul 5-120 karakter.'; end if;
  if not exists(select 1 from cities where id=cid) then raise exception 'Pilih kota.'; end if;
  if d is null then raise exception 'Tanggal mulai wajib diisi.'; end if;
  if d<today then raise exception 'Tanggal mulai tidak boleh di masa lalu.'; end if;
  if d>today+730 then raise exception 'Tanggal terlalu jauh (maksimal 2 tahun ke depan).'; end if;
  if d2 is not null and (d2<d or d2-d>60) then raise exception 'Tanggal selesai harus setelah tanggal mulai (maksimal 60 hari).'; end if;
  if char_length(coalesce(ds,''))>(case when cat='naikgunung' then 4000 else 2000 end) then
    raise exception 'Deskripsi maksimal % karakter.', (case when cat='naikgunung' then 4000 else 2000 end); end if;
  if char_length(coalesce(p->>'venue',''))>120 or char_length(coalesce(p->>'price_label',''))>60
     or char_length(coalesce(p->>'genre',''))>40 or char_length(coalesce(p->>'lineup',''))>500
     or char_length(coalesce(p->>'duration',''))>40 or char_length(coalesce(p->>'organizer',''))>80
     then raise exception 'Ada isian yang terlalu panjang.'; end if;
  if pu is not null and position('/storage/v1/object/public/posters/'||uid::text||'/' in pu)=0 then raise exception 'Poster harus diunggah lewat formulir ini.'; end if;
  if tk is not null and (tk !~* '^https?://[^\s]+$' or char_length(tk)>500) then raise exception 'Link harus diawali http:// atau https://.'; end if;
  if ig is not null and ig !~ '^[A-Za-z0-9._]{1,30}$' then raise exception 'Akun Instagram tidak valid.'; end if;
  if left(wa,1)='0' then wa:='62'||substr(wa,2); end if;
  if wa<>'' and wa !~ '^62[0-9]{8,13}$' then raise exception 'Nomor WhatsApp tidak valid.'; end if;
  if cat='naikgunung' then
    if mt is null or char_length(mt) not between 3 and 80 then raise exception 'Pilih atau tulis nama gunung tujuan.'; end if;
    if alt is not null and alt not between 0 and 6000 then raise exception 'Ketinggian tidak masuk akal.'; end if;
    if dif is not null and dif not in ('pemula','menengah','sulit') then raise exception 'Tingkat kesulitan tidak valid.'; end if;
    if q is null or q not between 1 and 500 then raise exception 'Kuota peserta 1-500.'; end if;
    if wa='' and tk is null then raise exception 'Isi nomor WhatsApp atau link pendaftaran agar peserta bisa menghubungi.'; end if;
    select nullif(string_agg(x,E'\n'),'') into rd from (
      select trim(l) as x from regexp_split_to_table(coalesce(p->>'rundown',''),E'\r?\n') as l
      where trim(l) ~ '^[^|]{1,20}\|[^|]{1,30}\|[^|]{1,120}$' limit 40) r;
  else
    mt:=null; alt:=null; dif:=null; q:=null; rd:=null;
  end if;
  if (select count(*) from event_submissions s join events e on e.id=s.event_id where s.user_id=uid and e.status='pending')>=5 then
    raise exception 'Maksimal 5 pengajuan menunggu persetujuan. Tunggu admin memeriksa dulu.'; end if;
  if (select count(*) from event_submissions where user_id=uid and created_at>now()-interval '24 hours')>=8 then
    raise exception 'Batas pengajuan harian tercapai. Coba lagi besok.'; end if;

  sl:=trim(both '-' from regexp_replace(lower(t),'[^a-z0-9]+','-','g'));
  sl:=left(sl,60)||'-'||to_char(d,'YYYYMMDD')||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,6);
  insert into events(title,slug,category,city_id,venue,event_date,end_date,price_label,description,poster_url,ticket_url,source_ig,
                     genre,lineup,mountain,altitude_mdpl,difficulty,duration,quota,contact_wa,organizer,rundown,status,is_community)
  values(t,sl,cat,cid,nullif(trim(p->>'venue'),''),d,d2,nullif(trim(p->>'price_label'),''),ds,pu,tk,ig,
         case when cat='konser' then nullif(trim(p->>'genre'),'') end, case when cat='konser' then nullif(trim(p->>'lineup'),'') end,
         mt,alt,dif,case when cat='naikgunung' then nullif(trim(p->>'duration'),'') end,
         q,nullif(wa,''),nullif(trim(p->>'organizer'),''),rd,'pending',true)
  returning id into v;
  insert into event_submissions(event_id,user_id) values(v,uid);
  return v;
end $function$;
