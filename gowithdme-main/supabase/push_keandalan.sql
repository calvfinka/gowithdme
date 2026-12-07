-- GoWithDME: keandalan notifikasi (Sesi 1). Jalankan di Supabase > SQL Editor SETELAH schema_push.sql. Aman dijalankan ulang.
--
-- push_mark: satu panggilan untuk mencatat hasil pengiriman satu putaran (menggantikan satu-satu per langganan di Edge Function):
--   p_ok      -> last_sent_at = p_started, fail_count = 0
--   p_dead    -> dihapus (HTTP 404/410: langganan sudah tidak berlaku)
--   p_failed  -> fail_count + 1; yang mencapai p_max_fails dihapus
-- Hanya service role (Edge Function). Bila fungsi ini belum dipasang, Edge Function otomatis memakai cara lama (per 200 id) tanpa error.
create or replace function push_mark(
  p_ok bigint[], p_dead bigint[], p_failed bigint[], p_started timestamptz, p_max_fails int default 5
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_ok int := 0; n_dead int := 0; n_fail int := 0; n_drop int := 0; mx int := greatest(1, coalesce(p_max_fails, 5));
begin
  update push_subscriptions set last_sent_at = coalesce(p_started, now()), fail_count = 0
   where id = any (coalesce(p_ok, '{}'::bigint[]));
  get diagnostics n_ok = row_count;

  delete from push_subscriptions where id = any (coalesce(p_dead, '{}'::bigint[]));
  get diagnostics n_dead = row_count;

  update push_subscriptions set fail_count = fail_count + 1
   where id = any (coalesce(p_failed, '{}'::bigint[]));
  get diagnostics n_fail = row_count;

  delete from push_subscriptions
   where id = any (coalesce(p_failed, '{}'::bigint[])) and fail_count >= mx;
  get diagnostics n_drop = row_count;

  return jsonb_build_object('ok', n_ok, 'dead', n_dead, 'failed', n_fail, 'dropped', n_drop);
end $$;
revoke all on function push_mark(bigint[], bigint[], bigint[], timestamptz, int) from public, anon, authenticated;
grant execute on function push_mark(bigint[], bigint[], bigint[], timestamptz, int) to service_role;
