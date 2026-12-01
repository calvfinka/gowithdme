import test from "node:test";
import assert from "node:assert/strict";
await import("../js/pwa-ui/core.js");
const C = globalThis.IB_PwaCore;
const prov = c => ({ Bandung: "Jabar", Bogor: "Jabar", Medan: "Sumut" }[c] || "");
const base = { cat: "", when: "", free: false, near: false, city: "", q: "" };
const list = [
  { id: 1, title: "Konser A", city: "Bandung", start: "2026-11-30", tags: ["konser"], niche: "musik", price: "Gratis" },
  { id: 2, title: "Ngopi", city: "Bogor", start: "2026-12-05", tags: ["ngopi"], niche: "kuliner", price: "Rp50.000" },
  { id: 3, title: "Film", city: "Medan", start: "2026-12-20", tags: ["film"], niche: "hobi", price: "" }];
const ids = f => C.filter(list, { ...base, ...f }, "2026-11-30", prov).map(x => x.id);
test("filter aplikasi: kategori, waktu, gratis, lokasi, cari", () => {
  assert.deepEqual(ids({}), [1, 2, 3]);
  assert.deepEqual(ids({ cat: "nongkrong" }), [2]);
  assert.deepEqual(ids({ cat: "nonton" }), [3]);
  assert.deepEqual(ids({ when: "today" }), [1]);
  assert.deepEqual(ids({ when: "week" }), [1, 2]);
  assert.deepEqual(ids({ free: true }), [1]);
  assert.deepEqual(ids({ near: true, city: "Bandung" }), [1, 2]);
  assert.deepEqual(ids({ q: "film" }), [3]);
});
test("sisa slot tidak pernah negatif", () => {
  assert.equal(C.slotsLeft({ capacity: 4, filled: 1 }), 3);
  assert.equal(C.slotsLeft({ capacity: 4, filled: 6 }), 0);
  assert.equal(C.slotsLeft({ capacity: 4, filled: 1, status: "full" }), 0);
});
test("sapaan memakai nama depan dari data akun, kosong untuk tamu", () => {
  assert.equal(C.firstName([null, "", "Siti Rahma"]), "Siti");
  assert.equal(C.firstName([undefined, "  "]), "");
});
test("harga singkat untuk lencana event", () => {
  assert.equal(C.shortPrice("Mulai Dari Rp50.000-Rp100.000"), "Dari Rp50rb");
  assert.equal(C.shortPrice("Mulai Rp180.000"), "Rp180rb");
  assert.equal(C.shortPrice("Rp1.500.000"), "Rp1,5jt");
  assert.equal(C.shortPrice("Rp1.500.000", true), "Rp1.5M");
  assert.equal(C.shortPrice("Gratis"), "Gratis");
  assert.equal(C.shortPrice("Rp0"), "Gratis");
  assert.equal(C.shortPrice(""), "");
  assert.equal(C.shortPrice(null), "");
});
