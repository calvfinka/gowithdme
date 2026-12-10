# Aplikasi Android native (Capacitor + Firebase)

Pembungkus ada di `android-app/` dan TIDAK mempengaruhi situs. Aplikasi memuat https://gowithdme.com di WebView dan mendaftar ke
Firebase Cloud Messaging (FCM). Notifikasi memakai channel `gwm_high` (prioritas tinggi) supaya muncul sebagai pop-up melayang.
Kode sisi situs: `js/push-native.js` (aktif hanya di aplikasi). Kode server: `supabase/functions/push-digest/fcm.js`.

## Pasang (urut, semua bisa dari browser HP)

**1. Secret GitHub: isi google-services.json**
Buka berkas `google-services.json` dengan penampil teks di HP, salin SEMUA isinya. Di GitHub repo:
Settings > Secrets and variables > Actions > New repository secret. Nama: `GOOGLE_SERVICES_JSON`, isi: tempel.

**2. Secret Supabase: akun layanan Firebase**
Firebase > Project settings > Service accounts > Generate new private key (mengunduh JSON, JANGAN masuk repo).
Supabase > Edge Functions > Secrets > tambah `FCM_SERVICE_ACCOUNT`, isi: seluruh isi JSON itu.

**3. Deploy ulang fungsi push-digest** (berkas berubah: index.ts, dan baru: fcm.js)
Codespace:  `supabase functions deploy push-digest --no-verify-jwt`
Lewat dashboard: unggah empat berkas `index.ts`, `digest.js`, `mark.js`, `fcm.js`; Verify JWT OFF.

**4. Push ke GitHub** (situs memuat js/push-native.js). Codespace:
`python3 tools/build.py && npm test && git add -A && git commit -m "Android native push" && git push`

**5. Bangun APK**
GitHub > tab Actions > "Android APK" > Run workflow. Tunggu hijau (5 sampai 10 menit), buka run-nya,
unduh artifact `gowithdme-apk` (berkas zip berisi `app-debug.apk`), ekstrak, pasang di HP
(izinkan "Pasang dari sumber tidak dikenal").

## Uji
1. Buka aplikasi, login (email), Profil > Notifikasi konser > pilih kota > Aktifkan > izinkan.
2. Panel Admin > uji notifikasi (mode test mengirim ke perangkat milikmu, termasuk aplikasi native).
3. Pop-up melayang harus muncul; ketuk = membuka halaman Event.
4. Bila tidak muncul: Pengaturan HP > Aplikasi > GoWithDME > Notifikasi > kategori "GoWithDME" = Penting/Urgent.

## Batasan yang perlu diketahui
- Login Google TIDAK jalan di WebView (Google menolak). Pakai login email. Solusinya plugin login Google native (belum dibuat).
- Notifikasi chat (`chat-push`) belum ke aplikasi native: kode fungsinya tidak ada di repo (hanya README). Digest, status pengajuan, dan pengingat sudah.
- APK ini bertanda tangan debug: cukup untuk pasang langsung. Play Store butuh build rilis + keystore (belum disiapkan).
- Paket `com.gowithdme.app` harus sama dengan di Firebase (workflow memeriksanya).
