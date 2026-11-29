import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = globalThis;
await import("../js/push-core.js");
const P = globalThis.IB_PushCore;

const GEO = {
  Bandung: [-6.9175, 107.6191],
  Cimahi: [-6.8722, 107.5425],
  Lembang: [-6.8117, 107.6177],
  Bogor: [-6.595, 106.8166],
  Jakarta: [-6.2088, 106.8456],
  Surabaya: [-7.2575, 112.7521],
};
const KEY = "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U"; // contoh kunci VAPID publik (65 byte)

test("nearby: radius 0 = hanya kota pilihan; radius besar menambah kota terdekat berurutan", () => {
  assert.deepEqual(P.nearby("bandung", 0, GEO), ["Bandung"]);
  const r25 = P.nearby("Bandung", 25, GEO);
  assert.equal(r25[0], "Bandung");
  assert.deepEqual(r25.slice(1), ["Cimahi", "Lembang"]);
  assert.ok(!r25.includes("Bogor") && !r25.includes("Jakarta"));
  assert.ok(P.nearby("Bandung", 50, GEO).includes("Cimahi"));
});
test("nearby: kota tak dikenal -> daftar kosong; radius tak sah jatuh ke bawaan 25 km", () => {
  assert.deepEqual(P.nearby("Atlantis", 25, GEO), []);
  assert.equal(P.radius(7), 25);
  assert.equal(P.radius("10"), 10);
  assert.deepEqual(P.nearby("Bandung", 999, GEO), P.nearby("Bandung", 25, GEO));
});
test("categories: hanya yang diizinkan, tanpa duplikat, kosong -> konser", () => {
  assert.deepEqual(P.categories(["festival", "Konser", "festival", "hack"]), ["festival", "konser"]);
  assert.deepEqual(P.categories([]), ["konser"]);
  assert.deepEqual(P.categories(null), ["konser"]);
});
test("support: aturan iPhone, izin ditolak, dan peramban lama", () => {
  const base = { secure: true, hasSW: true, hasPush: true, hasNotif: true, permission: "default", ua: "Chrome Android" };
  assert.deepEqual(P.support(base), { ok: true });
  assert.equal(P.support({ ...base, secure: false }).reason, "insecure");
  assert.equal(P.support({ ...base, permission: "denied" }).reason, "denied");
  const iosTab = { ...base, hasPush: false, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", standalone: false };
  assert.equal(P.support(iosTab).reason, "ios_install");
  assert.deepEqual(P.support({ ...iosTab, hasPush: true, standalone: true }), { ok: true });
  assert.equal(P.support({ ...base, hasPush: false }).reason, "unsupported");
  assert.equal(P.support({ ...base, hasPush: false, ua: "x", platform: "MacIntel", maxTouchPoints: 5 }).reason, "ios_install"); // iPadOS menyamar sebagai Mac
});
test("keyBytes: kunci VAPID valid jadi 65 byte; kunci kosong/rusak -> null", () => {
  const b = P.keyBytes(KEY);
  assert.equal(b.length, 65);
  assert.equal(b[0], 4);
  assert.equal(P.keyBytes(""), null);
  assert.equal(P.keyBytes("pendek"), null);
  assert.equal(P.keyBytes("A".repeat(87)), null); // panjang pas tapi byte pertama bukan 0x04
});
test("subRow: wajib https dan kunci lengkap", () => {
  const ok = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "pp", auth: "aa" } };
  assert.deepEqual(P.subRow(ok), { endpoint: ok.endpoint, p256dh: "pp", auth: "aa" });
  assert.equal(P.subRow({ ...ok, endpoint: "http://x" }), null);
  assert.equal(P.subRow({ endpoint: ok.endpoint, keys: { p256dh: "pp" } }), null);
  assert.equal(P.subRow(null), null);
});
test("payload: bentuk argumen push_save, tanpa koordinat", () => {
  const sub = { endpoint: "https://web.push.apple.com/x", keys: { p256dh: "pp", auth: "aa" } };
  const p = P.payload(sub, { city: "bandung", radius: 25, categories: ["konser"] }, GEO, "en");
  assert.equal(p.p_city, "Bandung");
  assert.equal(p.p_radius, 25);
  assert.deepEqual(p.p_cities, ["Bandung", "Cimahi", "Lembang"]);
  assert.deepEqual(p.p_categories, ["konser"]);
  assert.equal(p.p_lang, "en");
  assert.ok(!JSON.stringify(p).match(/-6\.\d|107\.\d/));
  assert.equal(P.payload(sub, { city: "Atlantis" }, GEO, "id"), null);
});
