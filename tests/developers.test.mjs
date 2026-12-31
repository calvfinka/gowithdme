import test from "node:test";
import assert from "node:assert/strict";
await import("../js/developers-core.js");
const C = globalThis.IB_DevCore;

const ok = { name: "Info Konser Bandung", url: "https://konser.example.id", purpose: "Menampilkan jadwal konser terdekat di aplikasi komunitas kami.",
  cname: "Budi", email: "Budi@Contoh.id", chan: "08123456789", est: 500, scopes: ["events:read"] };

test("validate: data benar lolos, email diubah ke huruf kecil", () => {
  const r = C.validate(ok);
  assert.equal(r.ok, true);
  assert.equal(r.v.email, "budi@contoh.id");
});
test("validate: tiap aturan memberi kunci pesan yang tepat", () => {
  const bad = (patch, key, field) => { const r = C.validate({ ...ok, ...patch }); assert.equal(r.ok, false); assert.equal(r.key, key); assert.equal(r.field, field); };
  bad({ name: "ab" }, "dvj_e_name", "name");
  bad({ name: "x".repeat(61) }, "dvj_e_name", "name");
  bad({ url: "http://a.id" }, "dvj_e_url", "url");
  bad({ url: "https://a" }, "dvj_e_url", "url");
  bad({ url: "https://a b.id" }, "dvj_e_url", "url");
  bad({ purpose: "pendek sekali" }, "dvj_e_purpose_min", "purpose");
  bad({ purpose: "x".repeat(45) }, "dvj_e_purpose_min", "purpose");            // 45 huruf tanpa spasi: kurang dari 6 kata
  bad({ purpose: "kata ".repeat(101) }, "dvj_e_purpose_max", "purpose");
  bad({ cname: "B" }, "dvj_e_cname", "cname");
  bad({ email: "bukan-email" }, "dvj_e_email", "email");
  bad({ chan: "abc" }, "dvj_e_chan", "chan");
  bad({ chan: "@abc" }, "dvj_e_chan", "chan");
  bad({ est: 0 }, "dvj_e_est", "est");
  bad({ est: 1000001 }, "dvj_e_est", "est");
  bad({ est: 2.5 }, "dvj_e_est", "est");
  bad({ est: "" }, "dvj_e_est", "est");
  bad({ scopes: [] }, "dvj_e_scopes", "scopes");
  bad({ scopes: ["events:write"] }, "dvj_e_scopes", "scopes");
});
test("validate: kontak WhatsApp (08xx, +62xx) dan Telegram (@nama) diterima", () => {
  for (const chan of ["08123456789", "+62 812-3456-789", "@budi_dev"]) assert.equal(C.validate({ ...ok, chan }).ok, true, chan);
});
test("validate: scope ganda dan tak dikenal dibuang, sisanya dipertahankan", () => {
  const r = C.validate({ ...ok, scopes: ["events:read", "events:read", "x:y", "mountains:read"] });
  assert.deepEqual(r.v.scopes, ["events:read", "mountains:read"]);
});
test("keyState: aktif, dicabut, kedaluwarsa", () => {
  const now = Date.parse("2026-12-11T00:00:00Z");
  assert.equal(C.keyState({ revoked_at: null, expires_at: null }, now), "active");
  assert.equal(C.keyState({ revoked_at: null, expires_at: "2027-01-01T00:00:00Z" }, now), "active");
  assert.equal(C.keyState({ revoked_at: null, expires_at: "2026-12-10T00:00:00Z" }, now), "expired");
  assert.equal(C.keyState({ revoked_at: "2026-12-01T00:00:00Z", expires_at: null }, now), "revoked");
});
test("canIssue: hanya approved dan kurang dari 2 kunci aktif (cermin api_key_issue)", () => {
  const now = Date.parse("2026-12-11T00:00:00Z");
  const act = { revoked_at: null, expires_at: null }, rev = { revoked_at: "2026-12-01T00:00:00Z" }, exp = { revoked_at: null, expires_at: "2026-12-01T00:00:00Z" };
  assert.equal(C.canIssue({ status: "approved" }, [], now), true);
  assert.equal(C.canIssue({ status: "approved" }, [act, rev, exp], now), true);
  assert.equal(C.canIssue({ status: "approved" }, [act, act], now), false);
  for (const s of ["pending", "rejected", "suspended"]) assert.equal(C.canIssue({ status: s }, [], now), false, s);
  assert.equal(C.canIssue(null, [], now), false);
});
test("looksLikeKey dan prefixLabel", () => {
  assert.equal(C.looksLikeKey("gwd_live_" + "a1".repeat(24)), true);
  assert.equal(C.looksLikeKey("gwd_live_xyz"), false);
  assert.equal(C.looksLikeKey(null), false);
  assert.equal(C.prefixLabel("a1b2c3d4"), "gwd_live_a1b2c3d4…");
});
test("usageView: 7 hari, terlama dulu, hari ini terakhir; kunci tanpa data = nol", () => {
  const u = { today: "2027-01-02", keys: { k1: [1, 0, 2, 0, 0, 3, 4] } };
  const v = C.usageView(u, "k1");
  assert.deepEqual([v.days[0].date, v.days[6].date, v.today, v.week, v.max], ["2026-12-27", "2027-01-02", 4, 10, 4]);
  assert.equal(C.usageView(u, "lain").week, 0);
  assert.equal(C.usageView(null, "k1"), null);
});
test("example: selalu placeholder, tiap endpoint, curl dan fetch", () => {
  for (const p of C.ENDPOINTS) for (const lang of ["curl", "js"]) {
    const s = C.example(lang, "https://x.test/api", p);
    assert.ok(s.includes("Bearer gwd_live_...") && s.includes("https://x.test/api" + p), lang + p);
    assert.equal(/gwd_live_[0-9a-f]{8}/.test(s), false);
  }
});
test("pingView: sukses, galat memakai reason, kuota habis", () => {
  assert.deepEqual(C.pingView(200, { ok: true, daily_remaining: 7 }, "59"), { ok: true, status: 200, daily: 7, minute: 59, reason: null, message: null });
  const e = C.pingView(401, { error: { reason: "invalid_key", message: "x" } }, null);
  assert.deepEqual([e.ok, e.reason, e.message, e.daily], [false, "invalid_key", "x", null]);
  const q = C.pingView(429, { error: { reason: "daily_quota" } }, "0");
  assert.deepEqual([q.daily, q.minute], [0, null]);
});
const API = await import("../supabase/functions/api/core.js");
test("sample: meta sama dengan API asli, endpoint ada dan tanpa scope artists:read", () => {
  for (const p of C.ENDPOINTS) {
    const r = API.route("/functions/v1/api" + p);
    assert.ok(r, p); assert.notEqual(r.scope, "artists:read");
    const s = C.sample(p), o = JSON.parse(s), real = API.meta();
    for (const k of Object.keys(real)) assert.deepEqual(o.meta[k], real[k], p + " meta." + k);
    assert.equal(/gwd_live_/.test(s), false);
  }
});
test("example: daftar kota dan kategori tanpa parameter", () => {
  for (const p of ["/cities", "/categories"]) assert.ok(C.example("curl", "https://x.test/api", p).includes('/api' + p + '"'));
});
