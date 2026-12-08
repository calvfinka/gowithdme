import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto as crypto } from "node:crypto";
import { isNative, tokenOf, NATIVE_PREFIX, parseAccount, assertion, message, failure, createSender } from "../supabase/functions/push-digest/fcm.js";

const b64 = (buf) => Buffer.from(buf).toString("base64").replace(/.{64}/g, "$&\n");
async function account() {
  const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const der = await crypto.subtle.exportKey("pkcs8", kp.privateKey);
  const pem = "-----BEGIN PRIVATE KEY-----\n" + b64(der) + "\n-----END PRIVATE KEY-----\n";
  return { kp, json: JSON.stringify({ client_email: "svc@p.iam.gserviceaccount.com", private_key: pem, project_id: "gowithdme-1" }) };
}

test("endpoint penanda: kenali dan ambil token", () => {
  assert.ok(isNative(NATIVE_PREFIX + "abc"));
  assert.equal(tokenOf(NATIVE_PREFIX + "abc:def"), "abc:def");
  assert.ok(!isNative("https://fcm.googleapis.com/fcm/send/xyz"));
  assert.equal(tokenOf("https://push.example/x"), "");
});

test("parseAccount: menolak JSON rusak / tidak lengkap", () => {
  assert.equal(parseAccount(""), null);
  assert.equal(parseAccount("{}"), null);
  assert.equal(parseAccount('{"client_email":"a"}'), null);
});

test("JWT RS256: tanda tangan sah dan klaim benar", async () => {
  const a = await account(); const acct = parseAccount(a.json);
  const jwt = await assertion(acct, 1000, crypto.subtle);
  const [h, c, s] = jwt.split(".");
  const dec = (x) => JSON.parse(Buffer.from(x, "base64url").toString());
  assert.deepEqual(dec(h), { alg: "RS256", typ: "JWT" });
  const cl = dec(c);
  assert.equal(cl.iss, "svc@p.iam.gserviceaccount.com"); assert.equal(cl.aud, "https://oauth2.googleapis.com/token");
  assert.equal(cl.scope, "https://www.googleapis.com/auth/firebase.messaging"); assert.equal(cl.exp, 4600);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", a.kp.publicKey, Buffer.from(s, "base64url"), new TextEncoder().encode(h + "." + c));
  assert.ok(ok);
});

test("pesan FCM: prioritas tinggi + channel gwm_high + data url", () => {
  const m = message("tok", { title: "T", body: "B", url: "https://gowithdme.com/id/e/x?src=push", tag: "gwm-digest", image: "http://insecure/x.jpg" }, { ttl: 100 }).message;
  assert.equal(m.token, "tok");
  assert.equal(m.android.priority, "HIGH"); assert.equal(m.android.ttl, "100s");
  assert.equal(m.android.notification.channel_id, "gwm_high");
  assert.equal(m.android.notification.notification_priority, "PRIORITY_HIGH");
  assert.equal(m.data.url, "https://gowithdme.com/id/e/x?src=push");
  assert.equal(m.notification.image, undefined);                       // gambar non-https dibuang
  assert.ok(Object.values(m.data).every((v) => typeof v === "string")); // data FCM wajib string
  assert.equal(message("t", {}, {}).message.notification.title, "GoWithDME");
});

test("galat: hanya UNREGISTERED/404 dianggap mati; sisanya sementara", () => {
  assert.equal(failure(404, "").statusCode, 404);
  assert.equal(failure(400, JSON.stringify({ error: { status: "INVALID_ARGUMENT" } })).statusCode, 400);
  assert.equal(failure(400, JSON.stringify({ error: { status: "NOT_FOUND" } })).statusCode, 404);
  assert.equal(failure(400, JSON.stringify({ error: { details: [{ errorCode: "UNREGISTERED" }] } })).statusCode, 404);
  assert.equal(failure(500, "<html>").statusCode, 500);
});

test("pengirim: token OAuth di-cache, pesan dikirim ke proyek yang benar", async () => {
  const a = await account(); const calls = []; let t = 0;
  const fetchFn = async (url, init) => {
    calls.push([url, init]);
    if (url.includes("oauth2")) return { ok: true, json: async () => ({ access_token: "AT", expires_in: 3600 }) };
    return { ok: true, text: async () => "" };
  };
  const s = createSender({ account: a.json, fetchFn, subtle: crypto.subtle, now: () => t });
  assert.ok(s.enabled);
  await s.send("tok1", { title: "x", body: "y", url: "u" }, { ttl: 60 });
  await s.send("tok2", { title: "x", body: "y", url: "u" }, { ttl: 60 });
  assert.equal(calls.filter((c) => c[0].includes("oauth2")).length, 1);
  const send = calls.filter((c) => c[0].includes("fcm.googleapis.com"));
  assert.equal(send.length, 2);
  assert.equal(send[0][0], "https://fcm.googleapis.com/v1/projects/gowithdme-1/messages:send");
  assert.equal(send[0][1].headers.Authorization, "Bearer AT");
  t = 3600 * 1000;                                                       // kedaluwarsa -> minta token baru
  await s.send("tok3", {}, {});
  assert.equal(calls.filter((c) => c[0].includes("oauth2")).length, 2);
});

test("pengirim: tanpa service account -> galat 503 (bukan 404, jangan hapus langganan)", async () => {
  const s = createSender({ account: "" });
  assert.equal(s.enabled, false);
  await assert.rejects(() => s.send("t", {}, {}), (e) => e.statusCode === 503);
});

test("pengirim: token tidak berlaku -> statusCode 404", async () => {
  const a = await account();
  const fetchFn = async (url) => url.includes("oauth2")
    ? { ok: true, json: async () => ({ access_token: "AT" }) }
    : { ok: false, status: 404, text: async () => JSON.stringify({ error: { status: "NOT_FOUND" } }) };
  const s = createSender({ account: a.json, fetchFn, subtle: crypto.subtle });
  await assert.rejects(() => s.send("t", {}, {}), (e) => e.statusCode === 404);
});
