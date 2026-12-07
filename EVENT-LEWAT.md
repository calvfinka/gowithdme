# SEO event lewat (PR: sitemap H+1, label selesai, rekomendasi)

File BARU saja; tidak ada file lama yang diubah:

| File | Fungsi |
| --- | --- |
| `tools/event_lewat.py` | skrip pasca-build (sitemap + halaman event lewat). Default dry-run. |
| `tests/event-lewat.test.mjs` | 5 tes unit (batas H+1, urutan rekomendasi, fallback wilayah, idempoten) |
| `.github/workflows/seo-event-lewat.yml` | menjalankan skrip setelah "Sinkron konten"; default dry-run |
| `EVENT-LEWAT.md` | berkas ini |

Tidak ada migrasi SQL: `supabase/hapus_event_lama.sql` (hapus permanen 12 bulan), `meeting_point`, `schema_keamanan_20261207.sql`, dan `schema_ajakan_titik_temu_20261207.sql` tidak disentuh.

## Urutan aman
1. Merge PR. Workflow berjalan dalam mode dry-run (variabel `EVENT_LEWAT_MODE` kosong): laporan muncul di log, tidak ada commit.
2. Lokal: `python3 tools/event_lewat.py` (dry-run) atau `--sample <slug>`.
3. Puas dengan laporan -> set variabel Actions `EVENT_LEWAT_MODE=apply`. Perubahan berlaku pada sinkron berikutnya (harian 04.07 WIB) atau Run workflow manual.
4. Lokal: `python3 tools/build.py && python3 tools/event_lewat.py --apply`.

## Rollback
- Cepat (tanpa revert): set `EVENT_LEWAT_MODE=off`, lalu jalankan "Sinkron konten". `build.py` membuat ulang seluruh `sitemap.xml` dan `id/e`, `en/e` dari nol, jadi hasilnya kembali persis seperti sebelum PR.
- Penuh: `git revert <merge-commit>` (atau hapus 4 file di atas), lalu jalankan "Sinkron konten".
- Database: tidak ada yang perlu di-rollback.

## Catatan
- `eventStatus` diset `https://schema.org/EventCompleted` sesuai permintaan, tetapi nilai itu tidak ada di schema.org. Untuk nilai sah: env `GWM_STATUS_LEWAT=https://schema.org/EventScheduled` (atau ubah `STATUS_LEWAT`); `endDate` yang sudah lewat sudah menandai event selesai.
- Halaman artis (`artis.gowithdme.com`) dan blog (`blog.gowithdme.com`) ada di repo/subdomain lain; sitemap repo ini memang tidak memuatnya.
- `llms.txt` masih mencantumkan event lewat (39 saat dianalisis). Tidak diubah di PR ini.
