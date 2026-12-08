Edge Function `chat-push` (kirim notifikasi pesan baru) dan `chat-push-rotate` (pulihkan langganan saat aplikasi tertutup) sudah terpasang
di proyek Supabase `infobarengan`. Trigger `trg_chat_push` memanggil `chat-push` lewat pg_net. Lihat supabase/PUSH.md.
Untuk menyalin sumber `chat-push` ke repo: Supabase > Edge Functions > chat-push > Code.
