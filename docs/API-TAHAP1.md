# API Developer Tahap 1 (kunci, scope, batas) , rancangan

Status: SQL sudah diuji kering di Supabase `infobarengan` (dibatalkan, belum dipasang). Edge Function dan SQL siap dipasang.

## Alur
1. Pengembang masuk (akun GoWithDME) lalu mengajukan aplikasi: `api_app_create(nama, deskripsi, url https, scope)`. Maks 3 aplikasi aktif/menunggu, 3 pengajuan per hari.
2. Pemilik (role admin) menyetujui di antrean: `api_admin_review(app, 'approved'|'rejected'|'suspended', scope, batas/menit, kuota/hari, catatan)`. Tercatat di `admin_audit`.
3. Setelah disetujui, pengembang membuat kunci: `api_key_issue(app)`. Bentuk `gwd_live_` + 48 hex. **Tampil sekali**; yang disimpan hanya sha256. Maks 2 kunci aktif per aplikasi (untuk pergantian), `api_key_revoke(kunci)` untuk mencabut.
4. Aplikasi memanggil API dengan `Authorization: Bearer gwd_live_...` (atau `X-API-Key`).

## Endpoint (Edge Function `api`)
| Alamat | Scope | Isi |
|---|---|---|
| `/ping` | kunci valid | cek kunci, sisa kuota harian |
| `/events?limit&offset&city&category&from=YYYY-MM-DD` | `events:read` | daftar event, kolom sama dengan API Tahap 0 (whitelist) |
| `/events/{slug}` | `events:read` | satu event |
| `/mountains?limit&offset&province` | `mountains:read` | 146 gunung (nama, provinsi, mdpl) |
Semua respons membawa `meta.attribution` (wajib ditampilkan). Header `X-RateLimit-Limit/Remaining`, `Retry-After` saat 429.

## Keamanan
- Semua tabel baru: RLS aktif, `anon`/`authenticated` dicabut. Pengembang hanya BACA aplikasinya dan kunci tanpa kolom `key_hash`; menulis hanya lewat fungsi.
- `api_authorize`, `api_events_v1`, `api_mountains_v1` hanya `service_role` (dipanggil Edge Function).
- Kunci salah/dicabut tidak menulis apa pun ke database (tahan banjir permintaan palsu).
- Batas awal 60/menit dan 5.000/hari per kunci, bisa diubah per aplikasi saat persetujuan. Hitungan memakai 2 upsert per permintaan; cukup untuk puluhan pengembang. Bila ramai, pindahkan hitungan ke Cloudflare (Worker `api.gowithdme.com` + Rate Limiting) dan biarkan SQL hanya memeriksa kunci.
- Kunci di JavaScript browser = terbuka untuk umum. Docs harus menyarankan pemanggilan dari server.
- Poster, kontak WA, afiliasi, skor sorotan, sumber IG, event komunitas SENGAJA tidak dibuka (sama seperti Tahap 0).

## Sengaja belum
Dasbor `/developers`, antrean di `/admin` (sementara pemilik memakai SQL/RPC), izin khusus `api.manage` (sementara `is_owner()`), domain `api.gowithdme.com`, webhook dan scope tulis (Tahap 3), halaman docs.

## Pasang (berurutan, semua aman diulang)
1. SQL Editor Supabase: `supabase/schema_api.sql`, lalu `supabase/api_gunung_data.sql`.
2. Deploy: `supabase functions deploy api --no-verify-jwt`.
3. Uji: setujui satu aplikasi uji, buat kunci, `curl -H "Authorization: Bearer KUNCI" https://jhqkylnqvhrljpaknjcg.supabase.co/functions/v1/api/events?limit=2`.
