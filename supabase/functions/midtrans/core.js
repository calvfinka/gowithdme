// Logika murni pembayaran Midtrans (tanpa Deno/jaringan) supaya bisa diuji dengan `npm test`.
// Harga SELALU dihitung ulang di server dari paket + durasi; angka dari browser tidak dipercaya.
// Harus sama dengan PROMO_TIERS dan diskon di js/monetize-core.js (dijaga oleh tests/midtrans-core.test.mjs).

export const PRICE_PER_WEEK = { city_spotlight: 149000, national_portal: 499000 };
export const TIER_NAME = { city_spotlight: "City Spotlight", national_portal: "Banner Nasional (Portal Hero)" };

export function computeAmount(pkg, weeks) {
  const price = PRICE_PER_WEEK[pkg];
  if (!price) return 0; // free / tidak dikenal: tidak ada pembayaran
  const w = Math.max(1, Math.min(12, Math.round(Number(weeks) || 1)));
  const disc = w >= 4 ? 0.85 : w >= 2 ? 0.92 : 1;
  return Math.round(price * w * disc);
}

// order_id Midtrans harus unik tiap percobaan dan maks. 50 karakter. Kode lead tetap dipakai sebagai awalan.
export function buildOrderId(code, attempt) {
  const base = String(code || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 36);
  return `${base}-${Math.max(1, Number(attempt) || 1)}`.slice(0, 50);
}

// Kembalikan kode lead dari order_id (buang "-<percobaan>" di belakang).
export function codeFromOrderId(orderId) {
  const m = /^(.*)-\d{1,3}$/.exec(String(orderId || ""));
  return m ? m[1] : "";
}

export function buildSnapBody(lead, amount, orderId, finishUrl) {
  const body = {
    transaction_details: { order_id: orderId, gross_amount: amount },
    item_details: [{
      id: lead.package,
      price: amount,
      quantity: 1,
      name: `${TIER_NAME[lead.package] || lead.package} - ${lead.weeks || 1} minggu`.slice(0, 50),
    }],
    customer_details: {
      first_name: String(lead.organizer_name || "").slice(0, 60),
      ...(lead.contact_wa ? { phone: "+" + String(lead.contact_wa) } : {}),
      ...(lead.contact_email ? { email: lead.contact_email } : {}),
    },
    expiry: { unit: "hours", duration: 24 },
  };
  if (finishUrl) body.callbacks = { finish: finishUrl };
  return body;
}

async function sha512Hex(s) {
  const buf = await crypto.subtle.digest("SHA-512", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signatureFor(n, serverKey) {
  return sha512Hex(`${n.order_id}${n.status_code}${n.gross_amount}${serverKey}`);
}

// Perbandingan waktu-tetap agar tanda tangan tidak bisa ditebak lewat selisih waktu.
export async function verifySignature(n, serverKey) {
  if (!n || !n.signature_key || !serverKey) return false;
  const want = await signatureFor(n, serverKey);
  const got = String(n.signature_key).toLowerCase();
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

// -> "paid" | "pending" | "failed". Kartu capture hanya sah bila fraud_status accept.
export function mapStatus(n) {
  const t = n && n.transaction_status;
  if (t === "settlement") return "paid";
  if (t === "capture") return n.fraud_status === "accept" || !n.fraud_status ? "paid" : "pending";
  if (t === "pending" || t === "authorize") return "pending";
  if (t === "deny" || t === "cancel" || t === "expire" || t === "failure") return "failed";
  return "pending";
}

// "149000.00" -> 149000 (gross_amount di notifikasi berupa string desimal)
export function grossToIdr(g) {
  const v = Math.round(Number(g));
  return Number.isFinite(v) ? v : NaN;
}
