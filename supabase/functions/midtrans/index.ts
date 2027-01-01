// supabase/functions/midtrans/index.ts
// Pembayaran Midtrans (Snap) untuk order promosi GoWithDME.
//
//   POST .../functions/v1/midtrans/pay     {"code":"GoWithDME-BDG-CTY-AB12CD"}  -> {token, redirect_url, order_id, amount}
//   POST .../functions/v1/midtrans/notify  (webhook dari Midtrans; tanda tangan SHA-512 diperiksa, status dikonfirmasi ulang ke API Midtrans)
//
// Secret (Edge Functions > Secrets):
//   MIDTRANS_SERVER_KEY       wajib. Server Key, JANGAN pernah masuk repo atau browser
//   MIDTRANS_IS_PRODUCTION    "true" untuk produksi; selain itu memakai Sandbox
//   SITE_URL                  opsional, default https://gowithdme.com (halaman tujuan setelah bayar)
// SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY tersedia otomatis.
// Setelan: Verify JWT = OFF (deploy: supabase functions deploy midtrans --no-verify-jwt).
// URL notifikasi di dashboard Midtrans (Settings > Configuration > Payment Notification URL):
//   https://<proyek>.supabase.co/functions/v1/midtrans/notify
import { createClient } from "npm:@supabase/supabase-js@2";
import { buildOrderId, buildSnapBody, codeFromOrderId, computeAmount, grossToIdr, mapStatus, verifySignature } from "./core.js";

const SERVER_KEY = Deno.env.get("MIDTRANS_SERVER_KEY") ?? "";
const PROD = Deno.env.get("MIDTRANS_ENV") === "production" || (Deno.env.get("MIDTRANS_IS_PRODUCTION") ?? "").toLowerCase() === "true";
const SITE = (Deno.env.get("SITE_URL") ?? "https://gowithdme.com").replace(/\/+$/, "");
const SNAP_URL = PROD ? "https://app.midtrans.com/snap/v1/transactions" : "https://app.sandbox.midtrans.com/snap/v1/transactions";
const API_URL = PROD ? "https://api.midtrans.com/v2" : "https://api.sandbox.midtrans.com/v2";
const ORIGINS = ["https://gowithdme.com", "https://www.gowithdme.com", "https://calvfinka.github.io", "http://localhost:8000"];
const AUTH = "Basic " + btoa(SERVER_KEY + ":");

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const reply = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function pay(req: Request) {
  let code = "";
  try { code = String((await req.json())?.code ?? ""); } catch { /* body kosong */ }
  if (!/^[A-Za-z0-9_-]{6,60}$/.test(code)) return reply(req, { error: "kode order tidak valid" }, 400);

  if (code.startsWith("GWDAPI-")) return await payApi(req, code);

  const { data: lead } = await db.from("sponsorship_leads").select("package, weeks, pay_status").eq("order_code", code).maybeSingle();
  if (!lead) return reply(req, { error: "order tidak ditemukan" }, 404);
  if (lead.pay_status === "paid") return reply(req, { error: "order ini sudah lunas" }, 409);

  const amount = computeAmount(lead.package, lead.weeks); // harga dari server, bukan dari browser
  if (!amount) return reply(req, { error: "paket ini tidak perlu dibayar" }, 400);

  const { data: rows, error: pe } = await db.rpc("midtrans_prepare", { p_code: code, p_amount: amount });
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (pe || !row) return reply(req, { error: "order tidak bisa dibayar (batas percobaan tercapai atau sudah lunas)" }, 409);

  const orderId = buildOrderId(code, row.attempt);
  const r = await fetch(SNAP_URL, {
    method: "POST",
    headers: { Authorization: AUTH, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(buildSnapBody({ ...row, package: row.package }, amount, orderId, `${SITE}/id/?bayar=${encodeURIComponent(code)}`)),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.token) {
    console.error("midtrans snap gagal", r.status, JSON.stringify(j).slice(0, 300));
    return reply(req, { error: "Midtrans menolak permintaan. Coba lagi sebentar." }, 502);
  }
  return reply(req, { token: j.token, redirect_url: j.redirect_url, order_id: orderId, amount });
}

// Paket API developer: harga diambil dari order di database, bukan dari browser.
async function payApi(req: Request, code: string) {
  const { data: o } = await db.from("api_orders").select("plan, amount_idr, status").eq("order_code", code).maybeSingle();
  if (!o) return reply(req, { error: "order tidak ditemukan" }, 404);
  if (o.status === "paid") return reply(req, { error: "order ini sudah lunas" }, 409);
  const amount = Number(o.amount_idr);
  const orderId = buildOrderId(code, 1);
  const r = await fetch(SNAP_URL, {
    method: "POST",
    headers: { Authorization: AUTH, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      transaction_details: { order_id: orderId, gross_amount: amount },
      item_details: [{ id: `api_${o.plan}`, price: amount, quantity: 1, name: `GoWithDME API ${o.plan}` }],
      expiry: { unit: "hours", duration: 24 },
      callbacks: { finish: `${SITE}/id/developers` },
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.token) {
    console.error("midtrans snap api gagal", r.status);
    return reply(req, { error: "Midtrans menolak permintaan. Coba lagi sebentar." }, 502);
  }
  return reply(req, { token: j.token, redirect_url: j.redirect_url, order_id: orderId, amount });
}

async function notify(req: Request) {
  const n = await req.json().catch(() => null);
  if (!n || !n.order_id) return reply(req, { error: "bad request" }, 400);
  if (!(await verifySignature(n, SERVER_KEY))) return reply(req, { error: "signature tidak cocok" }, 403);

  // Jangan percaya isi notifikasi saja: tanya status resmi langsung ke Midtrans.
  const sr = await fetch(`${API_URL}/${encodeURIComponent(n.order_id)}/status`, { headers: { Authorization: AUTH, Accept: "application/json" } });
  if (!sr.ok) return reply(req, { ok: false, note: "status tidak ditemukan" }); // 200 agar uji notifikasi Midtrans tidak diulang
  const s = await sr.json();
  if (s.order_id !== n.order_id) return reply(req, { error: "order_id tidak cocok" }, 400);

  const code = codeFromOrderId(s.order_id);
  const status = mapStatus(s);
  if (code.startsWith("GWDAPI-")) {
    const { data, error: e } = await db.rpc("api_order_record", { p_code: code, p_status: status, p_paid_idr: grossToIdr(s.gross_amount) });
    if (e) { console.error("api_order_record", e.message); return reply(req, { error: "db" }, 500); }
    return reply(req, { ok: !!data, status });
  }
  const { data: ok, error } = await db.rpc("midtrans_record", {
    p_code: code, p_order_id: s.order_id, p_status: status, p_paid_idr: grossToIdr(s.gross_amount), p_type: s.payment_type ?? null,
  });
  if (error) { console.error("midtrans_record", error.message); return reply(req, { error: "db" }, 500); } // 500 -> Midtrans mengulang
  return reply(req, { ok: !!ok, status });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return reply(req, { error: "method" }, 405);
  if (!SERVER_KEY) return reply(req, { error: "belum dikonfigurasi" }, 503);
  const path = new URL(req.url).pathname.replace(/\/+$/, "");
  try {
    if (path.endsWith("/pay")) return await pay(req);
    if (path.endsWith("/notify")) return await notify(req);
  } catch (e) {
    console.error("midtrans", e);
    return reply(req, { error: "server" }, 500);
  }
  return reply(req, { error: "not found" }, 404);
});
