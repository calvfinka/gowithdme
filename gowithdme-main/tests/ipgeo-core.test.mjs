import test from "node:test";
import assert from "node:assert/strict";
globalThis.window = globalThis;
await import("../js/geo-core.js");
await import("../js/regions.js");
await import("../js/ipgeo-core.js");
const { normalize, pick, shouldDetect, stamp, bare, REFRESH_MS } = globalThis.IB_IpGeoCore;
const GEO = globalThis.IB_GEO;
const LISTED = ["Jakarta", "Bandung", "Surabaya", "Yogyakarta", "Medan"];
const NOW = 1_800_000_000_000;
const at = (n) => ({ country_code: "ID", city: n, lat: GEO[n]?.[0] ?? null, lon: GEO[n]?.[1] ?? null });
const P = (info) => pick(info, { listed: LISTED, geo: GEO });

/* ---------- normalize ---------- */
test("normalize GeoJS: koordinat berupa teks diubah jadi angka", () => {
  const r = normalize({ ip: "1.2.3.4", country_code: "ID", city: "Bandung", latitude: "-6.9175", longitude: "107.6191" });
  assert.deepEqual(r, { country_code: "ID", city: "Bandung", lat: -6.9175, lon: 107.6191 });
});
test("normalize ipwho.is: success:false (batas harian) dianggap gagal", () => {
  assert.equal(normalize({ success: false, message: "limit" }), null);
});
test("normalize ipwho.is: jawaban normal", () => {
  const r = normalize({ success: true, country_code: "id", city: "Surabaya", latitude: -7.25, longitude: 112.75 });
  assert.equal(r.country_code, "ID"); assert.equal(r.city, "Surabaya"); assert.equal(r.lat, -7.25);
});
test("normalize: sampah, kosong, atau tanpa negara -> null", () => {
  assert.equal(normalize(null), null);
  assert.equal(normalize("x"), null);
  assert.equal(normalize({ city: "Bandung" }), null);
});
test("normalize: kota/koordinat hilang tidak membuat error", () => {
  const r = normalize({ country_code: "ID" });
  assert.equal(r.city, ""); assert.equal(r.lat, null); assert.equal(r.lon, null);
});

/* ---------- bare ---------- */
test("bare: buang awalan/akhiran Kota, Kabupaten, City, Regency", () => {
  assert.equal(bare("Kota Bandung"), "bandung");
  assert.equal(bare("Bandung City"), "bandung");
  assert.equal(bare("Kabupaten Bandung"), "bandung");
  assert.equal(bare("Surabaya Regency"), "surabaya");
  assert.equal(bare("Bandung"), "bandung");
});

/* ---------- pick ---------- */
test("nama kota cocok dan ada eventnya: dipakai langsung", () => {
  const r = P(at("Bandung"));
  assert.equal(r.city, "Bandung"); assert.equal(r.via, "name");
});
test("nama berawalan 'Kota' tetap cocok", () => {
  const r = P({ country_code: "ID", city: "Kota Surabaya", lat: -7.25, lon: 112.75 });
  assert.equal(r.city, "Surabaya");
});
test("Cimahi (belum ada event) -> Bandung lewat jarak", () => {
  const r = P(at("Cimahi"));
  assert.equal(r.city, "Bandung"); assert.equal(r.via, "geo"); assert.ok(r.km <= 35);
});
test("Jakarta Selatan -> Jakarta", () => {
  const r = P(at("Jakarta Selatan"));
  assert.equal(r.city, "Jakarta");
});
test("kota jauh dari semua kota ber-event: tidak menebak", () => {
  const r = P(at("Jayapura"));
  assert.equal(r.city, ""); assert.equal(r.reason, "far");
});
test("kota yang punya event tapi lebih dari 35 km: ditolak", () => {
  const r = pick(at("Cimahi"), { listed: ["Bandung"], geo: GEO, maxKm: 5 });
  assert.equal(r.city, ""); assert.equal(r.reason, "far");
});
test("di luar Indonesia: tidak menebak", () => {
  const r = P({ country_code: "SG", city: "Singapore", lat: 1.35, lon: 103.8 });
  assert.equal(r.city, ""); assert.equal(r.reason, "country");
});
test("tanpa nama kota (hanya provinsi): tidak menebak walau koordinat ada", () => {
  const r = P({ country_code: "ID", city: "", lat: -6.9, lon: 107.6 });
  assert.equal(r.city, ""); assert.equal(r.reason, "nocity");
});
test("nama tak dikenal dan tanpa koordinat: tidak menebak", () => {
  const r = P({ country_code: "ID", city: "Entah", lat: null, lon: null });
  assert.equal(r.city, ""); assert.equal(r.reason, "nocoord");
});
test("tanpa kota ber-event sama sekali: tidak menebak", () => {
  const r = pick(at("Bandung"), { listed: [], geo: GEO });
  assert.equal(r.city, "");
});
test("info null aman", () => {
  assert.equal(P(null).city, "");
});

/* ---------- shouldDetect ---------- */
test("perangkat baru tanpa pilihan: first", () => {
  assert.equal(shouldDetect({ loc: null, flag: null, search: "" }, NOW), "first");
});
test("pilihan manual (tanpa auto) tidak pernah ditimpa", () => {
  const loc = JSON.stringify({ city: "Medan", prov: "", macro: "", radiusKm: 0 });
  assert.equal(shouldDetect({ loc, flag: null, search: "" }, NOW), "");
  assert.equal(shouldDetect({ loc, flag: "{}", search: "" }, NOW + 365 * 864e5), "");
});
test("tebakan otomatis masih baru: diam; sudah lewat 7 hari: refresh", () => {
  const loc = stamp("Bandung", NOW);
  assert.equal(shouldDetect({ loc, flag: "{}", search: "" }, NOW + 1000), "");
  assert.equal(shouldDetect({ loc, flag: "{}", search: "" }, NOW + REFRESH_MS + 1), "refresh");
});
test("sudah pernah ditebak lalu pengunjung reset: tidak menebak lagi", () => {
  assert.equal(shouldDetect({ loc: null, flag: '{"t":1}', search: "" }, NOW), "");
});
test("tautan berparameter lokasi/pencarian dihormati", () => {
  for (const q of ["?kota=Bandung", "?prov=Jawa+Barat", "?macro=jawa", "?q=jazz", "?artis=x", "?genre=rock", "?a=1&kota=Medan", "?rad=20"]) {
    assert.equal(shouldDetect({ loc: null, flag: null, search: q }, NOW), "", q);
  }
  assert.equal(shouldDetect({ loc: null, flag: null, search: "?utm_source=ig" }, NOW), "first");
});
test("bot tidak ikut menebak", () => {
  assert.equal(shouldDetect({ loc: null, flag: null, search: "", bot: true }, NOW), "");
});
test("gwm_loc rusak dianggap pilihan manual: tidak disentuh", () => {
  assert.equal(shouldDetect({ loc: "{rusak", flag: null, search: "" }, NOW), "");
});

/* ---------- stamp ---------- */
test("stamp: tetap terbaca oleh pembaca gwm_loc lama (city/prov/macro/radiusKm)", () => {
  const o = JSON.parse(stamp("Bandung", NOW));
  assert.equal(o.city, "Bandung"); assert.equal(o.prov, ""); assert.equal(o.macro, ""); assert.equal(o.radiusKm, 0);
  assert.equal(o.auto, 1); assert.equal(o.at, NOW);
});
