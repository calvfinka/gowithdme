# Notifikasi konser di kota pengguna (Web Push)

Pengguna yang login bisa mengaktifkan sendiri di **Profil → Notifikasi konser**: pilih kota, jangkauan (hanya kota itu, atau +10/25/50 km), dan jenis acara (konser, festival). Izin notifikasi baru diminta setelah tombol ditekan. Maksimal **satu ringkasan per hari** (10.00 WIB), hanya bila ada event baru yang cocok.

Koordinat tidak dikirim ke server. Peramban menghitung kota mana saja yang masuk jangkauan (dari `IB_GEO`), lalu hanya daftar nama kota itu yang disimpan.

## Pasang sekali (urut)

Semua perintah dijalankan di Codespace, kecuali langkah SQL.

**1. Buat kunci VAPID**
```bash
npx web-push generate-vapid-keys
```
Salin *Public Key* dan *Private Key*. Private key jangan masuk repo.

**2. Isi kunci publik di situs** — `js/config.js`:
```js
VAPID_PUBLIC_KEY: "BEl6...",
```
Selama kosong, kartu notifikasi di Profil tersembunyi.

**3. SQL (Supabase > SQL Editor)**
Buat rahasia jadwal dulu (ganti dengan teks acak panjang, simpan salinannya untuk langkah 4):
```sql
select vault.create_secret('RAHASIA_ACAK_PANJANG', 'push_cron_secret');
```
Lalu jalankan seluruh isi `supabase/schema_push.sql`. Pastikan ekstensi `pg_cron` dan `pg_net` aktif (Database > Extensions).

**4. Pasang secret dan deploy Edge Function**
```bash
npm i -g supabase            # sekali saja, bila belum ada
supabase login
supabase link --project-ref jhqkylnqvhrljpaknjcg
supabase secrets set \
  VAPID_PUBLIC_KEY="BEl6..." \
  VAPID_PRIVATE_KEY="PRIVATE_KEY_DARI_LANGKAH_1" \
  VAPID_SUBJECT="mailto:halo@gowithdme.com" \
  PUSH_CRON_SECRET="RAHASIA_ACAK_PANJANG"
supabase functions deploy push-digest --no-verify-jwt
```
`PUSH_CRON_SECRET` harus sama persis dengan yang dibuat di langkah 3. Bila memakai dashboard, buat fungsi `push-digest` dengan Verify JWT **OFF** dan unggah tiga berkas: `index.ts`, `digest.js`, dan `mark.js`.

**4b. SQL keandalan (disarankan)** — jalankan `supabase/push_keandalan.sql` di SQL Editor. Isinya fungsi `push_mark`: hasil kirim (berhasil / mati / gagal) dicatat dalam SATU panggilan, bukan satu query per langganan. Bila belum dijalankan, Edge Function tetap jalan dengan pembaruan massal per 200 id (ringkasan hasil `?sync=1` memuat `"mark":"rpc"` atau `"mark":"fallback"` supaya kelihatan yang mana).

**5. Bangun ulang situs dan push**
```bash
python3 tools/build.py
git add -A && git commit -m "Notifikasi konser" && git push
```

## Uji

1. Buka `/id/profil` (Android Chrome, atau desktop), pilih kota, tekan **Aktifkan notifikasi**, izinkan.
2. Cek langganan masuk: `select city, radius_km, cities, categories from push_subscriptions;`
3. Langganan baru hanya menerima event yang terbit **sesudah** diaktifkan. Untuk uji cepat, tandai langganan seolah aktif kemarin:
   ```sql
   update push_subscriptions set last_sent_at = now() - interval '2 days';
   select * from push_digest_due();     -- harus menampilkan event yang cocok (tidak mengirim)
   ```
4. Kirim sekarang: `select push_digest_kick();`, atau panggil langsung dengan `?sync=1` untuk melihat ringkasan hasil:
   ```bash
   curl -X POST "https://jhqkylnqvhrljpaknjcg.supabase.co/functions/v1/push-digest?sync=1" \
     -H "x-cron-secret: RAHASIA_ACAK_PANJANG" -d '{}'
   # tambahkan "dry": true di body untuk hanya menghitung, tanpa mengirim
   ```
5. Log fungsi: Supabase > Edge Functions > push-digest > Logs. Respons pg_net: `select * from net._http_response order by id desc limit 5;`

## Catatan

- **Android (Chrome, Samsung Internet):** langsung bisa. **iPhone/iPad:** hanya bila situs ditambahkan ke Layar Utama dan iOS 16.4+. Kartu di Profil menjelaskan ini.
- Tidak ada jaminan sampai (izin dimatikan, data situs dihapus, hemat baterai agresif). Langganan mati (HTTP 404/410) dibuang otomatis; yang gagal 5 kali berturut-turut juga.
- Event dianggap baru dari kolom `events.published_at`, yang diisi otomatis saat event terbit (draf yang baru dipublikasikan juga terhitung baru).
- Mematikan: tombol **Matikan** di Profil menghapus langganan di peramban dan di tabel. Akun dihapus = langganan ikut terhapus.
- Jadwal: ubah `'0 3 * * *'` (UTC) di akhir `schema_push.sql` lalu jalankan ulang blok `cron.schedule`.
- **Pemulihan otomatis (Sesi 1):** `js/push-sync.js` dimuat di semua halaman. Bila pengguna login dan izin notifikasi masih diberikan, ia memeriksa langganan di peramban (paling sering tiap 6 jam; langsung bila service worker memberi tahu). Langganan hilang, alamat berganti, kunci VAPID situs berganti, atau barisnya hilang di server: dibuat/disimpan ulang lewat `push_save`, alamat lama dibuang lewat `push_remove`. Pilihan (kota, jangkauan, jenis) diingat di `localStorage` perangkat itu, per akun; pengguna lama diambil dari barisnya di server saat pertama kali halaman dibuka. Tidak pernah meminta izin baru dan tidak mengirim koordinat.
- Service worker punya handler `pushsubscriptionchange`: membuat langganan ulang dengan kunci yang sama lalu memberi tahu halaman yang terbuka. Menyimpan ke server butuh sesi login, jadi dilakukan halaman; bila tidak ada halaman terbuka, dilakukan pada kunjungan berikutnya. Selama jeda itu digest harian ke alamat lama gagal (404/410) dan barisnya dibuang; langganan baru memulai dari saat disimpan, jadi event yang terbit di antaranya tidak ikut dikirim.
- Mematikan di Profil juga menghapus pilihan yang diingat, supaya tidak dihidupkan lagi diam-diam. Pengguna yang mencabut izin di pengaturan peramban tidak disentuh.

## Pengukuran (Sesi 2)

Supaya kelihatan berapa notifikasi yang sampai dan berapa yang diketuk. Tidak menyimpan isi notifikasi, alamat perangkat, atau lokasi.

**Pasang (urutan penting):**
1. Situs utama, Supabase > SQL Editor: jalankan `supabase/push_pengukuran.sql` (tabel `push_log`, `push_tap_seen`, fungsi `push_log_add`, `push_track_tap`).
2. Repo admin, SQL Editor: jalankan `supabase/admin_push_stats.sql`.
3. Deploy ulang Edge Function: `supabase functions deploy push-digest --no-verify-jwt`.
4. Push kode situs utama dan admin ke GitHub seperti biasa.

**Cara kerja:**
- Setiap putaran kirim terjadwal menulis satu baris ringkasan ke `push_log` (dituju, terkirim, mati, gagal). Bila SQL belum dipasang, pengiriman tetap jalan; hasil `?sync=1` memuat `"logged":false`.
- Alamat tujuan notifikasi sekarang berakhiran `?src=push`. Saat pengguna login membuka situs lewat ketukan itu, `js/push-sync.js` memanggil `push_track_tap` lalu menghapus penanda dari alamat. Server menyimpan satu baris per pengguna per hari, jadi angkanya tidak bisa digelembungkan dengan memuat ulang.
- Tes dari Panel Admin tidak memakai `?src=push`, jadi tidak ikut dihitung.
- Panel Admin > Notifikasi menampilkan kartu "Pengukuran 14 hari": terkirim, diketuk, rasio ketuk, gagal/mati, dan rincian per hari (WIB).

**Cara membaca:** rasio ketuk adalah perkiraan. Ketukan dari pengguna yang tidak sedang login tidak terhitung, satu pengguna dengan dua perangkat dihitung satu ketukan, dan ketukan sehari setelah kiriman masuk ke hari ketuknya. Gunakan untuk melihat tren naik atau turun, bukan angka pasti. Data lebih dari 180 hari dibuang otomatis.


## Notifikasi lanjutan (Sesi 3)

Dua jenis notifikasi baru, selain digest event baru. Hanya untuk pengguna yang SUDAH mengaktifkan notifikasi di Profil (izin tetap opt-in, tidak ada izin baru).

| Jenis | Kapan | Tujuan ketukan |
|---|---|---|
| Status pengajuan event | Seketika, saat admin menyetujui / menolak (alasan penolakan ikut) | Halaman event (disetujui) atau halaman Ajukan (ditolak) |
| Pengingat event tersimpan | 09.30 WIB: acara mulai BESOK, atau acara multi-hari yang hari terakhirnya BESOK. Beberapa event digabung jadi satu notifikasi | Event itu, atau daftar Tersimpan bila lebih dari satu |
| Digest beberapa event baru | (sudah ada) 10.00 WIB | Kartu "Yang Baru Di Daerah Kamu" di beranda (`?terbaru=1`) |

**Batas 1 notifikasi per hari:** pengingat event tersimpan didahulukan; digest dilewati untuk pengguna yang sudah dikabari pengingat dalam 20 jam terakhir (event barunya ikut terkirim di digest berikutnya, tidak hilang). Kabar status pengajuan tidak dihitung karena hasil dari tindakan pengguna sendiri.

**Event tersimpan sekarang disinkronkan ke server** (tabel `event_saved`) untuk pengguna yang login, lewat `js/saved-sync.js`. Penggabungan = gabungan simpanan perangkat dan server (perangkat kosong tidak menghapus apa pun). Pengguna yang tidak login tetap hanya menyimpan di perangkat.

**Pasang (urut):**
1. Supabase > SQL Editor: jalankan `supabase/notifikasi_lanjutan.sql` (membuat `event_saved`, `push_queue`, trigger status, jadwal `push_saved` 09.30 WIB, dan memperbarui `push_digest_due`).
2. Deploy ulang Edge Function: `supabase functions deploy push-digest --no-verify-jwt` (berkas `index.ts` dan `digest.js` berubah).
3. `python3 tools/build.py`, lalu `git add -A`, commit, `git push`.

**Uji:**
```sql
select * from push_queue order by id desc limit 20;
select push_saved_enqueue();                -- isi antrean pengingat sekarang (tidak mengirim)
select * from push_queue_due('saved');      -- siapa yang akan dikirimi
select push_queue_kick('saved');            -- kirim sekarang
```
Atau panggil langsung: `curl -X POST ".../functions/v1/push-digest?sync=1" -H "x-cron-secret: ..." -d '{"queue":"saved"}'` (atau `"status"`); hasilnya `{due, sent, dead, failed, closed}`.

**Catatan:** iPhone/iPad tetap butuh situs di Layar Utama (iOS 16.4+). Ketukan notifikasi ini ikut terhitung di pengukuran lewat `?src=push`. Ide yang belum dikerjakan: artis favorit (belum ada tabel ikuti artis), ajakan barengan, pesan masuk, balasan forum.


## Notifikasi pesan kaya (Sesi 4)

Service worker (`src/sw.js` dan `sw.js`) sekarang bisa menampilkan notifikasi pesan seperti TikTok. Semua kolom di bawah OPSIONAL: bila server belum mengirimnya, tampilan lama (`title` + `body`) tetap dipakai persis seperti sebelumnya. Badge, bunyi/getar, dan pemblokiran tidak diubah.

Muatan `type: "chat"` yang dikenali (dikirim oleh Edge Function `chat-push`):

| Kolom | Isi | Efek |
|---|---|---|
| `name` | nama pengirim | judul menjadi "Pesan baru dari {name}" |
| `text` | isi singkat pesan (maks 140 huruf; foto/suara: kirim "📷 Foto" / "🎤 Pesan suara") | isi notifikasi |
| `icon` | alamat https foto pengirim | foto pengirim menggantikan logo; non-https diabaikan |
| `thread` | id percakapan | tag `gwm-chat-{thread}`: pesan baru dari orang yang sama MENGGANTIKAN notifikasi lama dan isinya digabung (5 baris terakhir, judul memuat jumlah) |
| `url` | `/id/pesan?t={thread}` | ketukan biasa dan tombol "Lihat" |
| `reply` | (opsional) alamat tombol "Balas"; default `url` + `balas=1` | tombol "Balas" |
| `lang` | `id` / `en` | label tombol (default mengikuti bahasa HP) |
| `badge` | jumlah belum dibaca | (tidak berubah) |

Tombol "Balas" dan "Lihat" tampil di Android Chrome / Samsung Internet. Peramban yang tidak mendukung tombol tetap menampilkan notifikasinya, tinggal diketuk.


## Notifikasi pesan saat aplikasi ditutup (Sesi 5)

- `sw.js` kini memulihkan langganan SENDIRI saat peramban memutar alamat push (event `pushsubscriptionchange` dan `periodicsync`): alamat baru dikirim ke Edge Function `chat-push-rotate` dengan alamat lama sebagai bukti. Alamat terakhir diingat lewat pesan `gwm-ep` dari `js/chat-live.js`.
- Pop-up melayang di HP: Android yang memutuskan (saluran notifikasi situs harus "Pop-up/Muncul di layar"). Kode mengirim `urgency: high`, getar, `renotify`, dan tidak senyap. Saat situs terbuka, `chat-live.js` menampilkan spanduk melayang sendiri.
- HP Samsung/Xiaomi: matikan penghemat baterai untuk Chrome dan aplikasi GoWithDME (Baterai > Batas penggunaan latar belakang > hapus dari "Aplikasi tidur"), kalau tidak notifikasi tertahan saat aplikasi ditutup.
- Install PWA: service worker hanya mengunduh halaman offline saat install; cangkang diunduh di belakang layar lewat pesan `gwm-warm` dari `js/pwa.js`.
