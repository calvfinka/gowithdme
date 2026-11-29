// supabase/functions/push-digest/index.ts
// Mengirim SATU ringkasan Web Push per langganan bila ada event baru yang cocok (kota + jangkauan + jenis acara).
// Dipanggil sekali sehari oleh pg_cron (supabase/schema_push.sql) dengan header x-cron-secret.
//
// Secret yang dibutuhkan (Edge Functions > Secrets, atau `supabase secrets set`):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...), PUSH_CRON_SECRET
// SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY sudah tersedia otomatis.
// Setelan: Verify JWT = OFF (fungsi memeriksa rahasianya sendiri): `supabase functions deploy push-digest --no-verify-jwt`.
//
// POST body (opsional): {"dry": true} -> hanya hitung siapa yang akan dikabari, tanpa mengirim.
// Query ?sync=1 -> tunggu sampai selesai dan balas ringkasan (untuk uji manual); tanpa itu langsung dibalas 202 dan kerja berlanjut.

import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";
import { buildPayload } from "./digest.js";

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
      const p = buildPayload({ lang: s.lang, city: s.city, events: s.events as never });
      if (!p) { ok.push(s.sub_id); return; }
      p.url = SITE + p.url;
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(p),
          { TTL: TTL_SECONDS, urgency: "normal" },
        );
        ok.push(s.sub_id);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.sub_id);   // langganan sudah tidak berlaku
        else failed.push(s.sub_id);
      }
    }));
  }

  if (ok.length) await db.from("push_subscriptions").update({ last_sent_at: startedAt, fail_count: 0 }).in("id", ok);
  if (dead.length) await db.from("push_subscriptions").delete().in("id", dead);
  for (const id of failed) {
    // naikkan penghitung gagal; buang bila sudah berulang kali gagal
    const { data: row } = await db.from("push_subscriptions").select("fail_count").eq("id", id).maybeSingle();
    const n = (row?.fail_count ?? 0) + 1;
    if (n >= MAX_FAILS) await db.from("push_subscriptions").delete().eq("id", id);
    else await db.from("push_subscriptions").update({ fail_count: n }).eq("id", id);
  }
  return { due: due.length, sent: ok.length, dead: dead.length, failed: failed.length };
}

Deno.serve(async (req) => {
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!sameSecret(req.headers.get("x-cron-secret") ?? "", CRON_SECRET)) return json({ error: "unauthorized" }, 401);
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return json({ error: "VAPID belum diatur" }, 500);

  let body: { dry?: boolean } = {};
  try { body = await req.json(); } catch { /* body kosong */ }
  const dry = body.dry === true;

  if (new URL(req.url).searchParams.get("sync") === "1" || dry) {
    try { return json(await run(dry)); } catch (e) { return json({ error: String((e as Error).message) }, 500); }
  }
  // @ts-ignore EdgeRuntime ada di runtime Supabase
  EdgeRuntime.waitUntil(run(false).then((r) => console.log("push-digest", JSON.stringify(r)), (e) => console.error("push-digest gagal", e)));
  return json({ queued: true }, 202);
});
