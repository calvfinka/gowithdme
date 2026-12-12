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
