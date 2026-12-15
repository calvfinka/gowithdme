-- GoWithDME: tambah kota Kebumen + kota otomatis dari GPS. Jalankan di Supabase > SQL Editor. Aman dijalankan ulang.
-- Prasyarat: schema.sql dan schema_kota.sql sudah dijalankan.
-- Cara kerja: saat pengguna menekan "Pakai lokasiku" dan mengizinkan GPS, peramban menghitung kota terdekat di perangkat (koordinat TIDAK dikirim).
-- Bila kota itu belum ada di tabel cities, peramban memanggil city_add_from_gps(nama). Fungsi hanya menerima nama yang ada di city_catalog,
-- jadi tidak ada nama sembarang yang bisa masuk.

insert into provinces(name) values
  ('DKI Jakarta'),
  ('Banten'),
  ('Jawa Barat'),
  ('Jawa Tengah'),
  ('DI Yogyakarta'),
  ('Jawa Timur'),
  ('Bali'),
  ('Nusa Tenggara Barat'),
  ('Nusa Tenggara Timur'),
  ('Aceh'),
  ('Sumatera Utara'),
  ('Sumatera Barat'),
  ('Riau'),
  ('Kepulauan Riau'),
  ('Jambi'),
  ('Sumatera Selatan'),
  ('Bengkulu'),
  ('Lampung'),
  ('Kepulauan Bangka Belitung'),
  ('Kalimantan Barat'),
  ('Kalimantan Tengah'),
  ('Kalimantan Selatan'),
  ('Kalimantan Timur'),
  ('Kalimantan Utara'),
  ('Sulawesi Utara'),
  ('Gorontalo'),
  ('Sulawesi Tengah'),
  ('Sulawesi Barat'),
  ('Sulawesi Selatan'),
  ('Sulawesi Tenggara'),
  ('Maluku'),
  ('Maluku Utara'),
  ('Papua'),
  ('Papua Barat'),
  ('Papua Barat Daya'),
  ('Papua Tengah'),
  ('Papua Pegunungan'),
  ('Papua Selatan')
on conflict (name) do nothing;

create table if not exists city_catalog(name text primary key, province text not null);
alter table city_catalog enable row level security;
drop policy if exists "katalog kota: baca" on city_catalog;
create policy "katalog kota: baca" on city_catalog for select using (true);

insert into city_catalog(name,province)
select c, t.prov from (values
  ('DKI Jakarta', array['Jakarta', 'Jakarta Selatan', 'Jakarta Pusat', 'Jakarta Barat', 'Jakarta Timur', 'Jakarta Utara', 'Kepulauan Seribu']),
  ('Banten', array['Tangerang', 'Tangerang Selatan', 'Serang', 'Cilegon', 'Pandeglang', 'Lebak']),
  ('Jawa Barat', array['Bandung', 'Cimahi', 'Lembang', 'Bogor', 'Bekasi', 'Depok', 'Karawang', 'Cirebon', 'Tasikmalaya', 'Garut', 'Sumedang', 'Majalengka', 'Sukabumi', 'Cianjur', 'Purwakarta', 'Kuningan', 'Subang', 'Pangandaran']),
  ('Jawa Tengah', array['Semarang', 'Solo', 'Magelang', 'Wonosobo', 'Dieng', 'Purwokerto', 'Tegal', 'Pekalongan', 'Salatiga', 'Kudus', 'Jepara', 'Cilacap', 'Kebumen', 'Karanganyar', 'Boyolali']),
  ('DI Yogyakarta', array['Yogyakarta', 'Sleman', 'Bantul', 'Gunungkidul', 'Kulon Progo']),
  ('Jawa Timur', array['Surabaya', 'Malang', 'Batu', 'Sidoarjo', 'Banyuwangi', 'Jember', 'Kediri', 'Madiun', 'Ponorogo', 'Lamongan', 'Probolinggo', 'Pasuruan', 'Lumajang', 'Mojokerto', 'Gresik', 'Tulungagung']),
  ('Bali', array['Denpasar', 'Badung', 'Gianyar', 'Tabanan', 'Buleleng', 'Karangasem', 'Klungkung']),
  ('Nusa Tenggara Barat', array['Mataram', 'Lombok Tengah', 'Lombok Timur', 'Lombok Utara', 'Sumbawa', 'Bima']),
  ('Nusa Tenggara Timur', array['Kupang', 'Labuan Bajo', 'Ende', 'Maumere', 'Sumba Timur']),
  ('Aceh', array['Banda Aceh', 'Sabang', 'Lhokseumawe', 'Takengon']),
  ('Sumatera Utara', array['Medan', 'Binjai', 'Pematangsiantar', 'Berastagi', 'Parapat', 'Sibolga', 'Padangsidimpuan']),
  ('Sumatera Barat', array['Padang', 'Bukittinggi', 'Payakumbuh', 'Solok', 'Dharmasraya', 'Mentawai']),
  ('Riau', array['Pekanbaru', 'Dumai', 'Siak']),
  ('Kepulauan Riau', array['Batam', 'Tanjungpinang', 'Karimun', 'Bintan']),
  ('Jambi', array['Jambi', 'Sungai Penuh', 'Kerinci']),
  ('Sumatera Selatan', array['Palembang', 'Prabumulih', 'Pagar Alam', 'Lubuklinggau', 'Lahat']),
  ('Bengkulu', array['Bengkulu', 'Curup']),
  ('Lampung', array['Bandar Lampung', 'Metro', 'Kalianda']),
  ('Kepulauan Bangka Belitung', array['Pangkalpinang', 'Tanjung Pandan']),
  ('Kalimantan Barat', array['Pontianak', 'Singkawang', 'Kapuas Hulu']),
  ('Kalimantan Tengah', array['Palangka Raya', 'Kotawaringin Barat', 'Sampit']),
  ('Kalimantan Selatan', array['Banjarmasin', 'Banjarbaru', 'Martapura']),
  ('Kalimantan Timur', array['Balikpapan', 'Samarinda', 'Bontang', 'Berau', 'Nusantara']),
  ('Kalimantan Utara', array['Tarakan', 'Tanjung Selor', 'Bulungan']),
  ('Sulawesi Utara', array['Manado', 'Bitung', 'Tomohon', 'Kotamobagu']),
  ('Gorontalo', array['Gorontalo']),
  ('Sulawesi Tengah', array['Palu', 'Luwuk', 'Poso']),
  ('Sulawesi Barat', array['Mamuju']),
  ('Sulawesi Selatan', array['Makassar', 'Parepare', 'Palopo', 'Toraja', 'Bulukumba']),
  ('Sulawesi Tenggara', array['Kendari', 'Baubau', 'Wakatobi']),
  ('Maluku', array['Ambon', 'Tual', 'Banda Neira']),
  ('Maluku Utara', array['Ternate', 'Tidore', 'Sofifi']),
  ('Papua', array['Jayapura', 'Biak']),
  ('Papua Barat', array['Manokwari', 'Fakfak']),
  ('Papua Barat Daya', array['Sorong', 'Raja Ampat']),
  ('Papua Tengah', array['Timika', 'Nabire']),
  ('Papua Pegunungan', array['Wamena']),
  ('Papua Selatan', array['Merauke'])
) as t(prov, arr), unnest(t.arr) as c
on conflict (name) do update set province=excluded.province;

-- Kebumen (Jawa Tengah) langsung dibuka.
insert into cities(province_id,name,slug)
select p.id,'Kebumen','kebumen' from provinces p where p.name='Jawa Tengah'
on conflict (slug) do nothing;

create or replace function city_add_from_gps(p_city text) returns table(id int, name text)
language plpgsql security definer set search_path=public as $$
declare v_name text; v_prov text; v_slug text;
begin
  if auth.uid() is null then raise exception 'Masuk dulu.'; end if;
  select c.name,c.province into v_name,v_prov from city_catalog c where lower(c.name)=lower(trim(p_city));
  if v_name is null then raise exception 'Kota belum dikenal.'; end if;
  if exists(select 1 from cities ci where lower(ci.name)=lower(v_name)) then
    return query select ci.id,ci.name from cities ci where lower(ci.name)=lower(v_name) order by ci.id limit 1; return;
  end if;
  v_slug:=regexp_replace(lower(v_name),'[^a-z0-9]+','-','g');
  insert into cities(province_id,name,slug)
    select p.id,v_name,v_slug from provinces p where p.name=v_prov
    on conflict (slug) do nothing;
  return query select ci.id,ci.name from cities ci where ci.slug=v_slug;
end $$;

revoke all on function city_add_from_gps(text) from public,anon;
grant execute on function city_add_from_gps(text) to authenticated;
