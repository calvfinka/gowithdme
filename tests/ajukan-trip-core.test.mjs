import { test } from "node:test";
import assert from "node:assert/strict";
await import("../js/ajukan-trip-core.js");
const C = globalThis.IB_TripCore;

test("parseRupiah: berbagai tulisan harga", () => {
  assert.equal(C.parseRupiah("Rp 325.000"), 325000);
  assert.equal(C.parseRupiah("325rb"), 325000);
  assert.equal(C.parseRupiah("325k"), 325000);
  assert.equal(C.parseRupiah("1,2jt"), 1200000);
  assert.equal(C.parseRupiah("799000"), 799000);
  assert.equal(C.parseRupiah(""), 0);
  assert.equal(C.parseRupiah("gratis"), 0);
});

test("priceLabel: Mulai bila lebih dari satu paket, tanpa harga tidak berlabel", () => {
  assert.equal(C.priceLabel([{ name: "All In", price: "799.000" }, { name: "Nebeng", price: "585rb" }]), "Mulai Rp585.000");
  assert.equal(C.priceLabel([{ name: "", price: "400000" }]), "Rp400.000");
  assert.equal(C.priceLabel([{ name: "x", price: "" }]), "");
});

test("dateSpan: unik, terurut, batas 60 hari, tanggal lampau", () => {
  const ok = C.dateSpan("2026-12-18", ["2026-12-25", "2026-12-18", "2027-01-01"], "2026-12-15");
  assert.equal(ok.ok, true); assert.equal(ok.start, "2026-12-18"); assert.equal(ok.end, "2027-01-01");
  assert.equal(C.dateSpan("2026-12-18", [], "2026-12-15").end, "");
  assert.equal(C.dateSpan("2026-12-18", ["2027-03-01"], "2026-12-15").reason, "span");
  assert.equal(C.dateSpan("2026-12-10", [], "2026-12-15").reason, "past");
  assert.equal(C.dateSpan("", [], "2026-12-15").reason, "none");
});

test("datesText: tanggal sebulan digabung", () => {
  assert.equal(C.datesText(["2026-12-18", "2026-12-25", "2027-01-01"]), "18, 25 Des 2026 • 1 Jan 2027");
});

test("lines & toggleLine", () => {
  assert.deepEqual(C.lines("- Guide\n• Guide\n2. Simaksi\n\n  Basecamp "), ["Guide", "Simaksi", "Basecamp"]);
  assert.equal(C.toggleLine("Guide", "Simaksi"), "Guide\nSimaksi");
  assert.equal(C.toggleLine("Guide\nSimaksi", "guide"), "Simaksi");
  assert.equal(C.hasLine("Guide", "GUIDE"), true);
});

test("cleanRundown: hanya baris 'Hari | Jam | Acara'", () => {
  const r = C.cleanRundown("Hari 1 | 20.00 | Kumpul\nHari 2 | 04.00 | Summit\nasal saja");
  assert.equal(r.count, 2); assert.deepEqual(r.bad, ["asal saja"]);
  assert.equal(r.text, "Hari 1 | 20.00 | Kumpul\nHari 2 | 04.00 | Summit");
});

test("buildDescription: bagian muncul hanya bila diisi", () => {
  const d = C.buildDescription({
    summary: "Open trip Merbabu.", type: "camp2", route: "Selo",
    tiers: [{ name: "All In", price: "799000" }, { name: "Nebeng", price: "585000" }],
    dates: ["2026-12-18", "2026-12-25"], meets: "Bandung: Kunafe Pasteur\nGarut: Limbangan",
    include: "Guide\nSimaksi", exclude: "Matras", terms: "DP Rp150.000"
  });
  assert.match(d, /^Open trip Merbabu\./);
  assert.match(d, /Jalur \/ basecamp: Selo\nJenis trip: Camp 2D1N/);
  assert.match(d, /Paket & harga per orang: All In Rp799\.000 • Nebeng Rp585\.000/);
  assert.match(d, /Jadwal keberangkatan: 18, 25 Des 2026/);
  assert.match(d, /Titik kumpul: Bandung: Kunafe Pasteur • Garut: Limbangan/);
  assert.match(d, /Include: Guide; Simaksi\./);
  assert.match(d, /Exclude: Matras\./);
  assert.match(d, /Syarat & ketentuan: DP Rp150\.000/);
  assert.equal(C.buildDescription({ summary: "Saja" }), "Saja");
});

test("problems: kode kesalahan pertama", () => {
  const base = { start: "2026-12-18", extraDates: [], type: "odt", tiers: [{ name: "", price: "325000" }], rundown: "" };
  assert.equal(C.problems(base, "2026-12-15"), "");
  assert.equal(C.problems({ ...base, tiers: [], price: "" }, "2026-12-15"), "price");
  assert.equal(C.problems({ ...base, tiers: [], price: "Gratis" }, "2026-12-15"), "");
  assert.equal(C.problems({ ...base, type: "other", duration: "" }, "2026-12-15"), "dur");
  assert.equal(C.problems({ ...base, extraDates: ["2027-06-01"] }, "2026-12-15"), "span");
  assert.equal(C.problems({ ...base, rundown: "ngawur" }, "2026-12-15"), "rundown");
  assert.equal(C.problems({ ...base, summary: "x".repeat(3901) }, "2026-12-15"), "long");
  // tanggal pulang ikut dihitung dalam batas 60 hari, tetapi bukan "jadwal keberangkatan"
  assert.equal(C.problems({ ...base, end: "2027-03-01" }, "2026-12-15"), "span");
  assert.equal(C.span({ ...base, end: "2026-12-20" }, "2026-12-15").end, "2026-12-20");
});
