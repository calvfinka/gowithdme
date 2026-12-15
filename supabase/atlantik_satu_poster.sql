-- Atlantik Traveller Indonesia: satu penyelenggara = satu entri dan satu rangkaian poster, trip dikelompokkan ODT vs Camp di deskripsi.
-- Menggantikan 16 entri per-gunung yang sebelumnya memakai poster yang sama (slug atlantik-traveller-*desember-2026 dan atlantik-traveller-open-trip-gunung-papandayan-2026).
-- Entri lama TIDAK dihapus: statusnya diubah ke 'draft' (tidak tampil publik). Pulihkan dengan blok ROLLBACK di bawah.
-- Aman dijalankan berulang.

insert into events(title,title_en,slug,category,city_id,venue,event_date,end_date,price_label,genre,mountain,difficulty,duration,organizer,description,description_en,poster_url,extra_posters,ticket_url,source_ig,contact_wa,is_community,status,published_at)
select 'Jadwal Open Trip Desember 2026 - Atlantik Traveller Indonesia','December 2026 Open Trip Schedule - Atlantik Traveller Indonesia','atlantik-traveller-jadwal-open-trip-desember-2026','naikgunung',c.id,
 'Meeting point Jakarta, Bekasi, Bandung, Garut, Tasikmalaya, Ciamis & Banjar','2026-12-18','2027-01-01','Mulai Rp100.000','Pendakian','Papandayan, Prau, Merbabu, Slamet, Gede & lainnya','pemula','One Day Trip (ODT) / Camp 2D1N','Atlantik Traveller Indonesia',
 $d$Jadwal open trip Desember 2026 dari Atlantik Traveller Indonesia, dikelompokkan per jenis trip. Paket All In & Sharecost/Nebeng. Tanggal yang tertera adalah tanggal trekking; keberangkatan H-1 (daftar jauh-jauh hari sebelum kuota habis).

ONE DAY TRIP (ODT) — start Jakarta, Bekasi, Bandung, Garut, Tasik, Ciamis (meeting point Jakarta/Bekasi khusus ODT)
• Gunung Papandayan via Cisurupan: Weekend 5, 6, 12, 20, 26, 27 • Weekday 10, 24, 31. Jakarta/Bekasi Rp370.000 • Bandung/Garut/Tasik/Ciamis Rp325.000
• Explore Galunggung via Kawah Galunggung: Weekend 5, 6, 12, 20, 26, 27 • Weekday 10, 24, 31. Jakarta/Bekasi Rp370.000 • Bandung/Garut/Tasik/Ciamis Rp100.000 (harga basecamp)
• Gunung Prau via Patak Banteng: Weekend 5, 19, 26 • Weekday 10, 24. Jakarta/Bekasi Rp580.000 • Bandung/Garut/Tasik/Ciamis Rp480.000
• Sunan Ibu via Kawah Putih: Weekend 5, 26 • Weekday 14, 24. Jakarta/Bekasi Rp370.000 • Bandung/Garut/Tasik/Ciamis Rp325.000
• Gunung Sagara via Sagara: Weekend 6, 19, 26 • Weekday 14, 24. Jakarta/Bekasi Rp360.000 • Bandung/Garut/Tasik/Ciamis Rp325.000
• Gunung Cikuray via Tapak Gerot: Weekend 5, 26 • Weekday 14, 24. Jakarta/Bekasi Rp360.000 • Bandung/Garut/Tasik/Ciamis Rp325.000
• Gunung Artapela via Girimulya: Weekend 5, 26 • Weekday 14, 24. Jakarta/Bekasi Rp360.000 • Bandung/Garut/Tasik/Ciamis Rp325.000
• Gunung Pangradinan: Weekend 5, 26. Jakarta/Bekasi Rp360.000 • Bandung/Garut/Tasik/Ciamis Rp290.000
• Talaga Bodas via Cisayong: Weekend 6, 19, 26. Tanpa transport Jakarta/Bekasi • Bandung/Garut/Tasik/Ciamis Rp100.000 (harga basecamp)
Include ODT: transportasi PP, driver/BBM/tol/parkir, tiket masuk, tour guide, fotografer, makan 1x, snack roti, air mineral, sticker/pin, P3K standar, basecamp, dokumentasi.

CAMP 2D1N — start Bandung, Garut, Tasik, Ciamis, Banjar
• Gunung Merbabu via Suwanting / Thekelan / Selo: 4-6, 18-20, 25-27, 30 Des-1 Jan. All In Rp799.000 • Sharecost/Nebeng Rp585.000
• Gunung Slamet via Bambangan / Permadi Guci: 11-13, 25-27, 30 Des-1 Jan. All In Rp698.000 • Sharecost/Nebeng Rp485.000
• Gunung Prau via Patak Banteng: 11-13, 25-27, 30 Des-1 Jan. All In Rp698.000 • Sharecost/Nebeng Rp485.000
• Gunung Sumbing via Gajah Mungkur / Garung: 18-20, 25-27. All In Rp698.000 • Sharecost/Nebeng Rp485.000
• Gunung Sindoro via Kledung / Watu Lunyu: 4-6, 18-20. All In Rp698.000 • Sharecost/Nebeng Rp485.000
• Gunung Ciremai via Apuy: 18-20. All In Rp750.000 • Sharecost/Nebeng Rp485.000
• Gunung Lawu via Candi Cheto: 18-20. All In Rp798.000 • Sharecost/Nebeng Rp585.000
• Gunung Gede via Putri: 18-20. All In Rp748.000 • Sharecost/Nebeng Rp585.000
• Gunung Papandayan via Cisurupan: 4-6, 30 Des-1 Jan. All In Rp650.000 • Sharecost/Nebeng Rp400.000
Include Camp All In: transportasi PP, BBM/driver/tol/parkir, simaksi 2D1N, makan 3x, cemilan malam, sarapan sebelum summit, guide & porter team, welcome drink, sop buah/cemilan, tenda kap. 4, lampu tenda, basecamp, peralatan masak & makan, P3K standar, tenda toilet, merchandise, sweeper, kebersihan basecamp, HT team, dokumentasi bersama, sertifikat (PDF). Sharecost/Nebeng: transportasi meeting point–basecamp PP, simaksi, guide, sweeper, basecamp.
Exclude: perlengkapan pribadi, porter pribadi, cemilan pribadi, makan di luar program, matras, obat pribadi, ojek & surat sehat (bila diperlukan).

TITIK KUMPUL: Jakarta/Bekasi (khusus ODT): depan RS Cawang Uki Jaktim, Hotel Amarossa Bekasi • Bandung: Kunafe Pasteur, Exit Tol Buah Batu, Exit Tol Cileunyi • Garut: Limbangan, Stasiun Garut, Bunderan Suci • Ciamis: Alun-Alun Ciamis, SPBU Cikoneng • Tasikmalaya: Lanud Wiradinata, Alun-Alun Tasikmalaya, Bunderan Tasikmalaya, Perempatan Cipasung, Alun-Alun Singaparna.

Pendaftaran: Admin 1 0819-3523-5393 • Admin 2 0878-9271-2630 • IG/TikTok @atlantik_traveller_id.$d$,
 $d$December 2026 open trip schedule from Atlantik Traveller Indonesia, grouped by trip type. All In and Sharecost/Nebeng (shared transport) packages. The dates shown are trekking dates; departure is the day before (register early before quota runs out).

ONE DAY TRIP (ODT) — start Jakarta, Bekasi, Bandung, Garut, Tasik, Ciamis (Jakarta/Bekasi meeting point is ODT only)
• Gunung Papandayan via Cisurupan: Weekend 5, 6, 12, 20, 26, 27 • Weekday 10, 24, 31. Jakarta/Bekasi Rp370.000 • Bandung/Garut/Tasik/Ciamis Rp325.000
• Explore Galunggung via Kawah Galunggung: Weekend 5, 6, 12, 20, 26, 27 • Weekday 10, 24, 31. Jakarta/Bekasi Rp370.000 • Bandung/Garut/Tasik/Ciamis Rp100.000 (basecamp price)
• Gunung Prau via Patak Banteng: Weekend 5, 19, 26 • Weekday 10, 24. Jakarta/Bekasi Rp580.000 • Bandung/Garut/Tasik/Ciamis Rp480.000
• Sunan Ibu via Kawah Putih: Weekend 5, 26 • Weekday 14, 24. Jakarta/Bekasi Rp370.000 • Bandung/Garut/Tasik/Ciamis Rp325.000
• Gunung Sagara via Sagara: Weekend 6, 19, 26 • Weekday 14, 24. Jakarta/Bekasi Rp360.000 • Bandung/Garut/Tasik/Ciamis Rp325.000
• Gunung Cikuray via Tapak Gerot: Weekend 5, 26 • Weekday 14, 24. Jakarta/Bekasi Rp360.000 • Bandung/Garut/Tasik/Ciamis Rp325.000
• Gunung Artapela via Girimulya: Weekend 5, 26 • Weekday 14, 24. Jakarta/Bekasi Rp360.000 • Bandung/Garut/Tasik/Ciamis Rp325.000
• Gunung Pangradinan: Weekend 5, 26. Jakarta/Bekasi Rp360.000 • Bandung/Garut/Tasik/Ciamis Rp290.000
• Talaga Bodas via Cisayong: Weekend 6, 19, 26. No Jakarta/Bekasi transport • Bandung/Garut/Tasik/Ciamis Rp100.000 (basecamp price)
ODT includes: round-trip transport, driver/fuel/toll/parking, entrance ticket, tour guide, photographer, 1 meal, bread snack, mineral water, sticker/pin, standard first aid, basecamp, documentation.

CAMP 2D1N — start Bandung, Garut, Tasik, Ciamis, Banjar
• Gunung Merbabu via Suwanting / Thekelan / Selo: 4-6, 18-20, 25-27, 30 Dec-1 Jan. All In Rp799.000 • Sharecost/Nebeng (shared transport) Rp585.000
• Gunung Slamet via Bambangan / Permadi Guci: 11-13, 25-27, 30 Dec-1 Jan. All In Rp698.000 • Sharecost/Nebeng (shared transport) Rp485.000
• Gunung Prau via Patak Banteng: 11-13, 25-27, 30 Dec-1 Jan. All In Rp698.000 • Sharecost/Nebeng (shared transport) Rp485.000
• Gunung Sumbing via Gajah Mungkur / Garung: 18-20, 25-27. All In Rp698.000 • Sharecost/Nebeng (shared transport) Rp485.000
• Gunung Sindoro via Kledung / Watu Lunyu: 4-6, 18-20. All In Rp698.000 • Sharecost/Nebeng (shared transport) Rp485.000
• Gunung Ciremai via Apuy: 18-20. All In Rp750.000 • Sharecost/Nebeng (shared transport) Rp485.000
• Gunung Lawu via Candi Cheto: 18-20. All In Rp798.000 • Sharecost/Nebeng (shared transport) Rp585.000
• Gunung Gede via Putri: 18-20. All In Rp748.000 • Sharecost/Nebeng (shared transport) Rp585.000
• Gunung Papandayan via Cisurupan: 4-6, 30 Dec-1 Jan. All In Rp650.000 • Sharecost/Nebeng (shared transport) Rp400.000
Camp All In includes: round-trip transport, fuel/driver/toll/parking, 2D1N permit, 3 meals, night snack, breakfast before summit, guide & porter team, welcome drink, fruit soup/snack, 4-person tent, tent lamp, basecamp, cooking & eating gear, standard first aid, toilet tent, merchandise, sweeper, basecamp cleaning, HT team, group documentation, PDF certificate. Sharecost/Nebeng: meeting point–basecamp round trip, permit, guide, sweeper, basecamp.
Not included: personal gear, personal porter, personal snacks, meals outside the program, sleeping mat, personal medicine, motorbike taxi & health letter if required.

MEETING POINTS: Jakarta/Bekasi (ODT only): in front of RS Cawang Uki East Jakarta, Hotel Amarossa Bekasi • Bandung: Kunafe Pasteur, Buah Batu Toll Exit, Cileunyi Toll Exit • Garut: Limbangan, Garut Station, Bunderan Suci • Ciamis: Ciamis Square, Cikoneng gas station • Tasikmalaya: Wiradinata Air Base, Tasikmalaya Square, Tasikmalaya Roundabout, Cipasung Intersection, Singaparna Square.

Registration: Admin 1 0819-3523-5393 • Admin 2 0878-9271-2630 • IG/TikTok @atlantik_traveller_id.$d$,
 'assets/posters/atlantik-desember-2026-cover.jpg',
 array['assets/posters/atlantik-desember-2026-odt.jpg','assets/posters/atlantik-desember-2026-include-odt.jpg','assets/posters/atlantik-desember-2026-camp.jpg','assets/posters/atlantik-desember-2026-include-camp.jpg','assets/posters/atlantik-desember-2026-daftar.jpg'],
 'https://wa.me/6281935235393','atlantik_traveller_id','6281935235393',false,'published',now()
from cities c where c.slug='tasikmalaya'
on conflict (slug) do update set title=excluded.title,title_en=excluded.title_en,description=excluded.description,description_en=excluded.description_en,
 poster_url=excluded.poster_url,extra_posters=excluded.extra_posters,price_label=excluded.price_label,event_date=excluded.event_date,end_date=excluded.end_date,
 mountain=excluded.mountain,duration=excluded.duration,status='published';

-- Sembunyikan entri per-gunung lama (bukan hapus)
update events set status='draft'
where organizer='Atlantik Traveller Indonesia' and slug<>'atlantik-traveller-jadwal-open-trip-desember-2026' and status='published';

-- ROLLBACK (jalankan bila ingin kembali ke entri per-gunung):
-- update events set status='published' where organizer='Atlantik Traveller Indonesia' and slug<>'atlantik-traveller-jadwal-open-trip-desember-2026' and status='draft';
-- update events set status='draft' where slug='atlantik-traveller-jadwal-open-trip-desember-2026';
