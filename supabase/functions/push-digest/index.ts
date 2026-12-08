// supabase/functions/push-digest/index.ts
// Mengirim SATU ringkasan Web Push per langganan bila ada event baru yang cocok (kota + jangkauan + jenis acara).
// Dipanggil sekali sehari oleh pg_cron (supabase/schema_push.sql) dengan header x-cron-secret.
//
// Secret yang dibutuhkan (Edge Functions > Secrets, atau `supabase secrets set`):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...), PUSH_CRON_SECRET
// SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY sudah tersedia otomatis.
// Setelan: Verify JWT = OFF (fungsi memeriksa rahasianya sendiri): `supabase functions deploy push-digest --no-verify-jwt`.
//
// MODE TES (dari panel admin): POST {"test":true} + header Authorization: Bearer <token login Pemilik>.
//   Hanya Pemilik atau staf berizin push.test (admin_push_can), dan HANYA dikirim ke langganan milik akun itu sendiri. Tidak mengubah last_sent_at dan tidak menyentuh pengguna lain.
//
// MODE ANTREAN (notifikasi lanjutan, supabase/notifikasi_lanjutan.sql): POST {"queue":"status"} (kabar pengajuan event, dipicu trigger)
//   atau {"queue":"saved"} (pengingat event tersimpan, dipicu jadwal 09.30 WIB). Tidak menyentuh last_sent_at milik digest.
//
// POST body (opsional): {"dry": true} -> hanya hitung siapa yang akan dikabari, tanpa mengirim.
// Query ?sync=1 -> tunggu sampai selesai dan balas ringkasan (untuk uji manual); tanpa itu langsung dibalas 202 dan kerja berlanjut.

import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";
import { buildPayload, buildQueuePayload } from "./digest.js";
import { mark, logRun } from "./mark.js";
import { createSender, isNative, tokenOf } from "./fcm.js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:halo@gowithdme.com";
const CRON_SECRET = Deno.env.get("PUSH_CRON_SECRET") ?? "";

const SITE = "https://gowithdme.com";
const TTL_SECONDS = 12 * 60 * 60;   // notifikasi yang tak sempat terkirim dalam 12 jam dibuang (basi)
const BATCH = 10;                   // pengiriman paralel
const MAX_FAILS = 5;                // gagal berturut-turut sebelum langganan dibuang

// Aplikasi Android native (Capacitor): token FCM disimpan sebagai endpoint penanda; lihat fcm.js
const fcm = createSender({ account: Deno.env.get("FCM_SERVICE_ACCOUNT") ?? "" });

type Target = { endpoint: string; p256dh: string; auth: string };
// Satu pintu kirim: Web Push untuk peramban, FCM untuk aplikasi native. Galat membawa statusCode (404/410 = langganan mati).
async function deliver(s: Target, payload: Record<string, unknown>, opt: { ttl: number; high: boolean }) {
  if (isNative(s.endpoint)) return fcm.send(tokenOf(s.endpoint), payload, { ttl: opt.ttl });
  return webpush.sendNotification(
    { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
    JSON.stringify(payload),
    { TTL: opt.ttl, urgency: opt.high ? "high" : "normal" },
  );
}

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

function sameSecret(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

type Due = { sub_id: number; endpoint: string; p256dh: string; auth: string; lang: string; city: string; events: unknown[] };

async function run(dry: boolean) {
  const startedAt = new Date().toISOString();   // last_sent_at memakai waktu MULAI, supaya event yang terbit saat proses berjalan tidak terlewat
  const { data, error } = await db.rpc("push_digest_due", { p_limit: 2000 });
  if (error) throw new Error("push_digest_due: " + error.message);
  const due = (data ?? []) as Due[];
  if (dry) return { due: due.length, sent: 0, dead: 0, failed: 0, dry: true };

  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
  const ok: number[] = [], dead: number[] = [], failed: number[] = [];

  for (let i = 0; i < due.length; i += BATCH) {
    await Promise.all(due.slice(i, i + BATCH).map(async (s) => {
      const p = buildPayload({ lang: s.lang, city: s.city, events: s.events as never, site: SITE });
      if (!p) { ok.push(s.sub_id); return; }
      p.url = SITE + p.url;
      try {
        await deliver(s, p, { ttl: TTL_SECONDS, high: false });
        ok.push(s.sub_id);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.sub_id);   // langganan sudah tidak berlaku
        else failed.push(s.sub_id);
      }
    }));
  }

  // satu panggilan push_mark (atau pembaruan massal bila SQL-nya belum dipasang), bukan satu query per langganan
  const m = await mark(db, { ok, dead, failed, startedAt, maxFails: MAX_FAILS });
  console.log("push-digest mark via", m.via);
  // pengukuran (Sesi 2): satu baris ringkasan per putaran; gagal mencatat tidak mempengaruhi hasil kirim
  const lg = await logRun(db, { due: due.length, sent: ok.length, dead: dead.length, failed: failed.length, via: m.via });
  return { due: due.length, sent: ok.length, dead: dead.length, failed: failed.length, mark: m.via, logged: lg.logged };
}

type QDue = { sub_id: number; endpoint: string; p256dh: string; auth: string; lang: string; queue_ids: number[]; items: unknown[] };

// Kirim isi antrean (status pengajuan / pengingat tersimpan). Hasil pengiriman ke langganan dicatat lewat mark() TANPA ok,
// jadi last_sent_at (patokan digest event baru) tidak berubah. Baris antrean ditandai terkirim bila minimal satu perangkat berhasil.
async function runQueue(mode: "status" | "saved") {
  const startedAt = new Date().toISOString();
  const { data, error } = await db.rpc("push_queue_due", { p_mode: mode, p_limit: 2000 });
  if (error) throw new Error("push_queue_due: " + error.message);
  const due = (data ?? []) as QDue[];
  if (!due.length) return { mode, due: 0, sent: 0, dead: 0, failed: 0 };

  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const done = new Set<number>(), dead: number[] = [], failed: number[] = [];
  let sent = 0;

  for (let i = 0; i < due.length; i += BATCH) {
    await Promise.all(due.slice(i, i + BATCH).map(async (s) => {
      const p = buildQueuePayload({ lang: s.lang, items: s.items as never, today });
      if (!p) { s.queue_ids.forEach((id) => done.add(id)); return; }   // tak ada yang layak dikabarkan: tutup supaya tidak berulang
      p.url = SITE + p.url;
      try {
        await deliver(s, p, { ttl: mode === "status" ? 24 * 60 * 60 : TTL_SECONDS, high: mode === "status" });
        sent++;
        s.queue_ids.forEach((id) => done.add(id));
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.sub_id);
        else failed.push(s.sub_id);
      }
    }));
  }

  await mark(db, { ok: [], dead, failed, startedAt, maxFails: MAX_FAILS });
  if (done.size) await db.rpc("push_queue_done", { p_ids: [...done] });
  return { mode, due: due.length, sent, dead: dead.length, failed: failed.length, closed: done.size };
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Tes kirim ke perangkat milik pemanggil saja (Pemilik / staf berizin push.test). Tidak memakai push_digest_due dan tidak mengubah last_sent_at.
async function runTest(token: string) {
  const { data: u, error: ue } = await db.auth.getUser(token);
  if (ue || !u?.user) return { status: 401, body: { error: "login tidak valid" } };
  const { data: allowed } = await db.rpc("admin_push_can", { p_uid: u.user.id, p_perm: "push.test" });
  if (allowed !== true) return { status: 403, body: { error: "tidak punya izin push.test" } };

  const { data: subs, error } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", u.user.id);
  if (error) return { status: 500, body: { error: error.message } };
  if (!subs?.length) return { status: 200, body: { subs: 0, sent: 0, dead: 0, failed: 0 } };

  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
  const jam = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }).format(new Date());
  const payload = ({ title: "[TEST] GoWithDME", body: "Uji notifikasi dari panel admin · " + jam + " WIB", url: SITE + "/id/event", tag: "gwm-test", image: SITE + "/assets/posters/5sos-jakarta-2026.jpg" });
  let sent = 0, dead = 0, failed = 0;
  const codes: number[] = [];
  for (const s of subs) {
    try {
      await deliver(s, payload, { ttl: 300, high: true });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode ?? 0;
      codes.push(code);
      if (code === 404 || code === 410) { dead++; await db.from("push_subscriptions").delete().eq("id", s.id); } else failed++;
    }
  }
  return { status: 200, body: { subs: subs.length, sent, dead, failed, codes } };
}

Deno.serve(async (req) => {
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json", ...CORS } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const cronOk = sameSecret(req.headers.get("x-cron-secret") ?? "", CRON_SECRET);
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!cronOk && !bearer) return json({ error: "unauthorized" }, 401);
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return json({ error: "VAPID belum diatur" }, 500);

  let body: { dry?: boolean; test?: boolean; queue?: string } = {};
  try { body = await req.json(); } catch { /* body kosong */ }
  if (!cronOk) {   // tanpa rahasia jadwal: hanya mode tes milik Pemilik yang boleh
    if (body.test !== true) return json({ error: "unauthorized" }, 401);
    const r = await runTest(bearer);
    return json(r.body, r.status);
  }
  const dry = body.dry === true;

  if (body.queue === "status" || body.queue === "saved") {
    const mode = body.queue;
    if (new URL(req.url).searchParams.get("sync") === "1") {
      try { return json(await runQueue(mode)); } catch (e) { return json({ error: String((e as Error).message) }, 500); }
    }
    // @ts-ignore EdgeRuntime ada di runtime Supabase
    EdgeRuntime.waitUntil(runQueue(mode).then((r) => console.log("push-queue", JSON.stringify(r)), (e) => console.error("push-queue gagal", e)));
    return json({ queued: true, queue: mode }, 202);
  }

  if (new URL(req.url).searchParams.get("sync") === "1" || dry) {
    try { return json(await run(dry)); } catch (e) { return json({ error: String((e as Error).message) }, 500); }
  }
  // @ts-ignore EdgeRuntime ada di runtime Supabase
  EdgeRuntime.waitUntil(run(false).then((r) => console.log("push-digest", JSON.stringify(r)), (e) => console.error("push-digest gagal", e)));
  return json({ queued: true }, 202);
});
