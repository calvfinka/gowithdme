import test from "node:test";
import assert from "node:assert/strict";
await import("../js/terbaru-core.js");
const K = globalThis.IB_TerbaruCore;
const NOW = Date.parse("2026-12-06T08:00:00Z");
const TODAY = "2026-12-06";
const iso = (h) => new Date(NOW - h * 36e5).toISOString();
const ev = (id, o = {}) => ({ id, title: "E" + id, city: "Bandung", event_date: "2026-12-20", created_at: iso(100), ...o });

test("cityOf: hanya kota pilihan pengguna; tebakan IP (auto) dan 'semua' diabaikan", () => {
  assert.equal(K.cityOf('{"city":"Bandung"}', null), "Bandung");
  assert.equal(K.cityOf('{"city":"Bandung","auto":1}', null), "");
  assert.equal(K.cityOf('{"city":"Bandung","auto":1}', null, true), "Bandung");
  assert.equal(K.cityOf('{"city":"semua"}', "Malang"), "Malang");
  assert.equal(K.cityOf(null, "*"), "");
  assert.equal(K.cityOf("{rusak", "Solo"), "Solo");
});
test("shouldShow: kunjungan pertama tidak, jeda >= 24 jam ya, ?terbaru=1 selalu", () => {
  assert.equal(K.shouldShow(null, NOW, false), false);
  assert.equal(K.shouldShow(String(NOW - 5 * 36e5), NOW, false), false);
  assert.equal(K.shouldShow(String(NOW - 25 * 36e5), NOW, false), true);
  assert.equal(K.shouldShow(String(NOW + 9e6), NOW, false), false);
  assert.equal(K.shouldShow(null, NOW, true), true);
});
test("baseline: dibatasi 30 hari ke belakang", () => {
  assert.equal(K.baseline(String(NOW - 2 * 864e5), NOW), NOW - 2 * 864e5);
  assert.equal(K.baseline(String(NOW - 90 * 864e5), NOW), NOW - 30 * 864e5);
  assert.equal(K.baseline(null, NOW), null);
});
test("pickFresh: baru setelah acuan, aktif, terbaru dulu, ikut kota", () => {
  const since = NOW - 48 * 36e5;
  const L = [ev(1, { created_at: iso(1) }), ev(2, { created_at: iso(5) }), ev(3, { created_at: iso(500) }), ev(4, { created_at: iso(2), event_date: "2026-11-01" }), ev(5, { created_at: iso(3), city: "Jakarta" })];
  assert.deepEqual(K.pickFresh(L, since, TODAY, "", 9).map((e) => e.id), [1, 5, 2]);
  assert.deepEqual(K.pickFresh(L, since, TODAY, "bandung", 9).map((e) => e.id), [1, 2]);
  assert.deepEqual(K.pickFresh(L, null, TODAY, "", 9), []);
});
test("pickFresh: tidak ada event baru -> kosong (UI menulis 'Belum ada event baru di daerah kamu')", () => {
  assert.deepEqual(K.pickFresh([ev(1)], NOW - 36e5, TODAY, "Bandung", 9), []);
});
test("pickHot: hanya event nyata yang aktif, urut jumlah dilihat, kota dulu lalu cadangan seluruh Indonesia", () => {
  const L = [ev(1), ev(2, { city: "Jakarta" }), ev(3, { event_date: "2026-01-01" })];
  const rows = [{ event_id: 2, views: 9 }, { event_id: 1, views: 4 }, { event_id: 3, views: 50 }, { event_id: "hantu", views: 99 }, { event_id: 1, views: 0 }];
  const a = K.pickHot(L, rows, TODAY, "Bandung", 3);
  assert.equal(a.scope, "city"); assert.deepEqual(a.items.map((x) => x.e.id), [1]);
  const b = K.pickHot(L, rows, TODAY, "Surabaya", 3);
  assert.equal(b.scope, "all"); assert.deepEqual(b.items.map((x) => x.e.id), [2, 1]);
  assert.deepEqual(K.pickHot(L, null, TODAY, "", 3).items, []);
});
test("pickEnding: berakhir <= 7 hari, urut paling cepat, kota didahulukan, tidak ikut yang sudah lewat", () => {
  const L = [ev(1, { event_date: "2026-12-05", end_date: "2026-12-08" }), ev(2, { event_date: "2026-12-06", city: "Jakarta" }), ev(3, { event_date: "2026-12-08" }), ev(4, { event_date: "2026-12-30" }), ev(5, { event_date: "2026-12-01", end_date: "2026-12-05" }), ev(6, { event_date: "2026-12-12" })];
  assert.deepEqual(K.pickEnding(L, TODAY, "", 9).map((e) => e.id), [2, 1, 3]);
  assert.deepEqual(K.pickEnding(L, TODAY, "Bandung", 9).map((e) => e.id), [1, 3, 2]);
  assert.equal(K.daysLeft(L[0], TODAY), 2);
  assert.deepEqual(K.leftKey(0), { k: "today" }); assert.deepEqual(K.leftKey(1), { k: "tomorrow" }); assert.deepEqual(K.leftKey(4), { k: "days", n: 4 });
});
test("pickCity: kota sendiri saja, jadwal terdekat dulu; tanpa kota kosong", () => {
  const L = [ev(1, { event_date: "2026-12-25" }), ev(2, { event_date: "2026-12-10" }), ev(3, { city: "Jakarta" })];
  assert.deepEqual(K.pickCity(L, TODAY, "Bandung", 9).map((e) => e.id), [2, 1]);
  assert.deepEqual(K.pickCity(L, TODAY, "", 9), []);
});
test("pickTemplates: hanya aktif dan dibuat setelah acuan", () => {
  const since = NOW - 24 * 36e5;
  const r = [{ slug: "a", created_at: iso(2), is_active: true }, { slug: "b", created_at: iso(2), is_active: false }, { slug: "c", created_at: iso(200), is_active: true }];
  assert.deepEqual(K.pickTemplates(r, since).map((x) => x.slug), ["a"]);
});
test("compose: satu event hanya sekali di seluruh kartu, dan data asli saja", () => {
  const L = [ev(1, { created_at: iso(1), event_date: "2026-12-07" }), ev(2, { event_date: "2026-12-08" }), ev(3, { event_date: "2026-12-30" })];
  const c = K.compose({ events: L, since: NOW - 48 * 36e5, today: TODAY, city: "Bandung", rows: [{ event_id: 1, views: 5 }, { event_id: 2, views: 3 }], tpl: [] });
  const ids = [...c.fresh.map((e) => e.id), ...c.hot.items.map((x) => x.e.id), ...c.city.map((e) => e.id), ...c.ending.map((e) => e.id)];
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => L.some((e) => e.id === id)));
});
test("eventHref: halaman statis per event; cadangan ke aplikasi", () => {
  assert.equal(K.eventHref({ slug: "a b" }), "e/a%20b");
  assert.equal(K.eventHref({ id: "x1", category: "naikgunung" }), "gunung?e=x1");
  assert.equal(K.eventHref({ id: "x2", category: "konser" }), "event?e=x2");
});
