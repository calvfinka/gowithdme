# Integrasi Discord GoWithDME

## Isi paket
- `tools/discord_setup.py` + `.github/workflows/discord-setup.yml`: penata server (role, kategori, channel, kunci baca-saja, pesan aturan)
- `supabase/schema_discord.sql`: tabel `discord_links` (RLS, hanya pemilik yang bisa baca)
- `supabase/functions/discord-sync/index.ts`: sambungkan akun + masukkan ke server + beri role Member
- `js/auth.js`: login Discord meminta scope `guilds.join`, lalu memanggil `discord-sync` secara senyap

Notifikasi event, digest mingguan, dan peringatan admin sudah ada (webhook), tidak diubah.

## Urutan pasang
1. Izin bot: di server Discord, Pengaturan Server > Peran > role bot > aktifkan **Manage Channels, Manage Roles, View Channels, Send Messages, Read Message History, Create Instant Invite**. Seret role bot ke posisi paling atas.
2. GitHub > repo > Settings > Secrets and variables > Actions: `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`.
3. Unzip di Codespace, timpa berkas, commit, push.
4. GitHub > Actions > **Discord setup** > Run workflow, biarkan *dry_run* aktif dulu. Baca ringkasannya. Lalu jalankan lagi dengan *dry_run* dimatikan.
5. Supabase > SQL Editor: jalankan `supabase/schema_discord.sql`.
6. Supabase > Edge Functions > buat fungsi `discord-sync`, tempel `index.ts`, **Verify JWT = OFF**, deploy.
   Secrets fungsi: `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_INVITE_URL` (opsional: tautan undangan permanen server).
7. Supabase > Authentication > Providers > Discord: pastikan aktif (sudah).
8. Uji: keluar dari website, masuk dengan Discord. Cek `select * from discord_links;` dan role Member di server.

## Catatan
- Layar izin Discord kini juga menampilkan "bergabung ke server untuk Anda" (scope `guilds.join`). Itu yang membuat masuk otomatis ke server.
- Token Discord pengguna hanya dipakai sekali di fungsi dan tidak disimpan.
- Pengguna yang login dengan Google/email belum tersambung. Tombol "Sambungkan Discord" di Profil bisa jadi tahap berikutnya.
- Jangan pernah menaruh token bot di repo atau chat. Bila bocor: Developer Portal > Bot > Reset Token.
