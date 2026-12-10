# Bungkus dengan PWABuilder

1. Jalankan build dan tes (Codespace):
   python3 tools/build.py && npm test
2. Commit dan push, tunggu deploy selesai:
   git add -A && git commit -m "Audit PWA: stub root, push, assetlinks" && git push
3. Buka https://www.pwabuilder.com, masukkan https://gowithdme.com, lalu pilih paket Android.
4. Setelah paket jadi, PWABuilder memberi SHA-256 fingerprint. Isi `.well-known/assetlinks.json`
   (ganti `[]`) dengan isi yang diberikan PWABuilder, commit, push, lalu cek:
   https://gowithdme.com/.well-known/assetlinks.json
   Tanpa ini, aplikasi Android menampilkan bilah alamat Chrome (bukan layar penuh).
5. Uji push: Profil > Notifikasi konser > "Uji notifikasi di perangkat ini" (tanpa server),
   lalu uji server lewat Panel Admin atau `?sync=1` (lihat supabase/PUSH.md).

Catatan iOS: paket iOS PWABuilder memakai WKWebView, yang tidak mendukung Web Push.
Notifikasi di iPhone hanya jalan bila situs dipasang lewat Safari > Tambah ke Layar Utama.
