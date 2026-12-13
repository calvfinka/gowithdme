# Pembayaran Midtrans (order promosi)

Alur: pengunjung isi formulir **Promote** → `submit_sponsor_lead` mencatat order → bila paket berbayar dan `MIDTRANS_ENABLED:true`, browser memanggil Edge Function `midtrans/pay` (hanya mengirim kode order) → server menghitung ulang harga, membuat transaksi Snap, browser membuka popup pembayaran → Midtrans memanggil `midtrans/notify` → server memeriksa tanda tangan, menanyakan status resmi ke Midtrans, lalu menandai lead **lunas** (`paid_at`, `paid_idr`, `invoice_no`, status `won`). Admin melihatnya di tab Sponsor. Featured tetap diaktifkan admin lewat `admin_activate_sponsor`.

## Pasang (urut)
1. **SQL:** Supabase > SQL Editor, jalankan `supabase/schema_midtrans.sql` (setelah `patch_sponsor_leads.sql`).
2. **Akun Midtrans:** daftar di dashboard.midtrans.com, mulai dari **Sandbox**. Ambil Client Key dan Server Key (Settings > Access Keys).
3. **Secret** (Supabase > Edge Functions > Secrets): `MIDTRANS_SERVER_KEY` (Server Key), `MIDTRANS_IS_PRODUCTION` (`false` untuk Sandbox, `true` untuk produksi). Opsional `SITE_URL`.
4. **Deploy:** `supabase functions deploy midtrans --no-verify-jwt`
5. **Webhook:** dashboard Midtrans > Settings > Configuration > Payment Notification URL = `https://<proyek>.supabase.co/functions/v1/midtrans/notify`
6. **Config situs:** di `js/config.js` isi `MIDTRANS_CLIENT_KEY`, `MIDTRANS_ENV: "sandbox"`, `MIDTRANS_ENABLED: true`, lalu commit dan push.
7. **Uji:** kirim order City Spotlight, bayar dengan kartu uji Midtrans, pastikan lead berubah lunas di admin. Setelah lolos, ganti ke kunci **Production** (Secret, `MIDTRANS_IS_PRODUCTION=true`, Client Key, `MIDTRANS_ENV: "production"`) dan ulangi satu uji kecil.

## Keamanan
- Server Key hanya di Supabase Secrets; yang ada di repo hanya Client Key (publik).
- Harga dihitung server dari paket + durasi (`supabase/functions/midtrans/core.js`); angka dari browser tidak dipercaya. Tes `tests/midtrans-core.test.mjs` menjaga hitungannya sama dengan `js/monetize-core.js`: ubah harga di kedua tempat sekaligus.
- Notifikasi ditolak bila tanda tangan SHA-512 salah; status dikonfirmasi ulang ke API Midtrans; nominal harus sama dengan harga yang dikunci server.
- `midtrans_prepare` dan `midtrans_record` hanya bisa dipanggil `service_role`.

## Catatan penting
- **Hosting:** aturan GitHub Pages melarang pemakaian untuk transaksi komersial. Karena situs sekarang menerima uang, pindahkan hosting ke Cloudflare Pages atau Netlify dari repo yang sama (lihat README, bagian Keamanan, privasi, hukum).
- **Midtrans produksi** butuh verifikasi bisnis/akun (data pemilik, rekening, dan URL situs yang memuat syarat, kebijakan privasi, dan harga). Halaman Syarat dan Privasi sudah ada; tambahkan kebijakan pengembalian dana bila belum.
- Kode order gagal/kedaluwarsa bisa dibayar ulang (maks 10 percobaan); order lunas tidak bisa dibayar dua kali.
