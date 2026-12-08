// Pengiriman ke aplikasi Android native lewat Firebase Cloud Messaging (HTTP v1).
// Fungsi murni + pengirim yang menerima fetch/subtle/waktu dari luar, jadi bisa diuji di Node (tests/fcm.test.mjs).
//
// Token FCM disimpan di tabel push_subscriptions yang SAMA dengan Web Push, dengan endpoint penanda:
//   https://fcm.native.invalid/<token>        (p256dh/auth diisi nilai tiruan; tidak dipakai)
// Jadi push_digest_due, push_mark, antrean, dan statistik tetap bekerja tanpa perubahan SQL.
// Secret: FCM_SERVICE_ACCOUNT = isi lengkap file JSON "service account" dari Firebase (Project settings > Service accounts).

export const NATIVE_PREFIX = "https://fcm.native.invalid/";
export const CHANNEL = "gwm_high";
const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export const isNative = (ep) => typeof ep === "string" && ep.startsWith(NATIVE_PREFIX);
export const tokenOf = (ep) => (isNative(ep) ? ep.slice(NATIVE_PREFIX.length) : "");

const b64u = (bytes) => {
  let s = ""; const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const b64uText = (t) => b64u(new TextEncoder().encode(t));

export function pemToDer(pem) {
  const b = String(pem || "").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const raw = atob(b); const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function parseAccount(json) {
  let o; try { o = typeof json === "string" ? JSON.parse(json) : json; } catch { return null; }
  if (!o || typeof o !== "object" || !o.client_email || !o.private_key || !o.project_id) return null;
  return { email: String(o.client_email), key: String(o.private_key), project: String(o.project_id) };
}

/* JWT (RS256) untuk ditukar dengan access token Google. */
export async function assertion(acct, nowSec, subtle) {
  const head = b64uText(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64uText(JSON.stringify({ iss: acct.email, scope: SCOPE, aud: TOKEN_URL, iat: nowSec, exp: nowSec + 3600 }));
  const key = await subtle.importKey("pkcs8", pemToDer(acct.key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + claims));
  return head + "." + claims + "." + b64u(sig);
}

const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");

/* Muatan notifikasi situs {title, body, url, tag, image} -> pesan FCM v1.
   Pakai blok "notification" + channel berprioritas tinggi: Android menampilkan sendiri (pop-up melayang) walau aplikasi tertutup.
   Data (url, tag) dibawa ke aplikasi saat notifikasi diketuk. */
export function message(token, p, opt = {}) {
  const ttl = Math.max(60, Math.min(opt.ttl || 43200, 2419200));
  const image = typeof p.image === "string" && /^https:\/\//.test(p.image) ? p.image : undefined;
  const data = { url: str(p.url, 500), tag: str(p.tag, 60) || "gwm" };
  return {
    message: {
      token,
      notification: { title: str(p.title, 100) || "GoWithDME", body: str(p.body, 240), ...(image ? { image } : {}) },
      data,
      android: {
        priority: "HIGH",
        ttl: ttl + "s",
        notification: {
          channel_id: CHANNEL, tag: data.tag, icon: "ic_stat_gwm", color: "#0E5A46",
          default_sound: true, default_vibrate_timings: true, notification_priority: "PRIORITY_HIGH", visibility: "PUBLIC",
        },
      },
    },
  };
}

/* Pemetaan galat: hanya token yang benar-benar tidak berlaku (UNREGISTERED / 404) dianggap mati (statusCode 404 = baris dibuang).
   Galat lain (muatan salah, izin, jaringan) = gagal sementara; jangan menghapus langganan karena bug kita sendiri. */
export function failure(status, body) {
  let code = status;
  try {
    const e = (typeof body === "string" ? JSON.parse(body) : body || {}).error || {};
    const d = Array.isArray(e.details) ? e.details.find((x) => x && x.errorCode) : null;
    if ((d && d.errorCode === "UNREGISTERED") || e.status === "NOT_FOUND") code = 404;
  } catch { /* bukan JSON */ }
  const err = new Error("FCM " + status); err.statusCode = code; return err;
}

export function createSender({ account, fetchFn = fetch, subtle = globalThis.crypto && globalThis.crypto.subtle, now = () => Date.now() }) {
  const acct = parseAccount(account);
  let cache = null;
  async function accessToken() {
    if (cache && cache.exp - 60000 > now()) return cache.token;
    const jwt = await assertion(acct, Math.floor(now() / 1000), subtle);
    const r = await fetchFn(TOKEN_URL, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + encodeURIComponent(jwt),
    });
    if (!r.ok) { const e = new Error("oauth " + r.status); e.statusCode = 503; throw e; }
    const j = await r.json();
    cache = { token: j.access_token, exp: now() + (Number(j.expires_in) || 3600) * 1000 };
    return cache.token;
  }
  return {
    enabled: !!acct,
    async send(token, payload, opt) {
      if (!acct) { const e = new Error("FCM_SERVICE_ACCOUNT belum diatur"); e.statusCode = 503; throw e; }
      const at = await accessToken();
      const r = await fetchFn("https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(acct.project) + "/messages:send", {
        method: "POST", headers: { Authorization: "Bearer " + at, "Content-Type": "application/json" },
        body: JSON.stringify(message(token, payload, opt)),
      });
      if (!r.ok) throw failure(r.status, await r.text().catch(() => ""));
      return true;
    },
  };
}
