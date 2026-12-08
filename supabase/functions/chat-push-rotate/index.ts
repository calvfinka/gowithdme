// chat-push-rotate: menyambung ulang langganan Web Push yang diputar peramban saat aplikasi TERTUTUP (dipanggil sw.js, tanpa login).
// Bukti = alamat langganan LAMA. Hanya mengganti baris yang sudah ada. Deploy: supabase functions deploy chat-push-rotate --no-verify-jwt
// (Sumber yang sama sudah terpasang di proyek Supabase.)
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const ok = (s = 200, b: unknown = { ok: true }) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const url = (v: unknown) => typeof v === "string" && /^https:\/\/[^\s]{20,990}$/.test(v);
const key = (v: unknown, a: number, b: number) => typeof v === "string" && /^[A-Za-z0-9_\-+/=]+$/.test(v) && v.length >= a && v.length <= b;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return ok(405, { error: "method" });
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return ok(400, { error: "json" }); }
  if (!url(b.old) || !url(b.endpoint) || !key(b.p256dh, 20, 200) || !key(b.auth, 8, 100)) return ok(400, { error: "invalid" });
  if (b.old === b.endpoint) return ok(200, { same: true });
  const { data: row, error } = await db.from("chat_push_subs").select("id,user_id").eq("endpoint", b.old as string).maybeSingle();
  if (error) return ok(500, { error: "db" });
  if (!row) return ok(404, { error: "unknown" });
  const { data: dup } = await db.from("chat_push_subs").select("id").eq("endpoint", b.endpoint as string).maybeSingle();
  if (dup) { await db.from("chat_push_subs").delete().eq("id", row.id); return ok(200, { merged: true }); }
  const { error: ue } = await db.from("chat_push_subs").update({ endpoint: b.endpoint as string, p256dh: b.p256dh as string, auth: b.auth as string, fail_count: 0, last_ok_at: null }).eq("id", row.id);
  if (ue) return ok(500, { error: "db" });
  return ok(200, { rotated: true });
});
