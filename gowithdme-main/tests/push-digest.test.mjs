import test from "node:test";
import assert from "node:assert/strict";
import { buildPayload, shortDate, posterUrl } from "../supabase/functions/push-digest/digest.js";

const ev = (title, slug, city = "Bandung", date = "2026-12-12", title_en) => ({ title, slug, city, date, title_en });

test("shortDate: id/en, tanggal rusak -> kosong", () => {
  assert.equal(shortDate("id", "2026-12-05"), "5 Des");
  assert.equal(shortDate("en", "2026-08-17"), "17 Aug");
  assert.equal(shortDate("id", "bukan tanggal"), "");
});
test("satu event: judul = judul event, tujuan = halaman event sesuai bahasa", () => {
  const p = buildPayload({ lang: "id", city: "Bandung", events: [ev("Boomfest Bandung", "boomfest-bandung")] });
  assert.equal(p.title, "Boomfest Bandung");
  assert.equal(p.body, "Bandung · 12 Des");
  assert.equal(p.url, "/id/e/boomfest-bandung?src=push");
  const en = buildPayload({ lang: "en", city: "Bandung", events: [ev("Konser A", "a", "Cimahi", "2026-12-12", "Concert A")] });
  assert.equal(en.title, "Concert A");
  assert.equal(en.url, "/en/e/a?src=push");
});
test("beberapa event: satu ringkasan, maksimal 3 judul + sisanya dihitung", () => {
  const evs = [1, 2, 3, 4, 5].map((i) => ev("Konser " + i, "k" + i));
  const p = buildPayload({ lang: "id", city: "Bandung", events: evs });
  assert.equal(p.title, "5 event baru di Bandung");
  assert.equal(p.body, "Konser 1 · Konser 2 · Konser 3 +2 lainnya");
  assert.equal(p.url, "/id/?terbaru=1&src=push");   // ketukan membuka kartu "Yang Baru Di Daerah Kamu"
});
test("event dari kota sekitar: judul menyebut 'dan sekitarnya' / 'and nearby'", () => {
  const evs = [ev("A", "a", "Bandung"), ev("B", "b", "Cimahi")];
  assert.equal(buildPayload({ lang: "id", city: "Bandung", events: evs }).title, "2 event baru di Bandung dan sekitarnya");
  assert.equal(buildPayload({ lang: "en", city: "Bandung", events: evs }).title, "2 new events in Bandung and nearby");
});
test("kosong atau tanpa slug -> null; judul panjang dipotong", () => {
  assert.equal(buildPayload({ lang: "id", city: "X", events: [] }), null);
  assert.equal(buildPayload({ lang: "id", city: "X", events: [{ title: "x" }] }), null);
  const long = buildPayload({ lang: "id", city: "X", events: [ev("A".repeat(200), "s")] });
  assert.ok(long.title.length <= 70);
});

test("poster: https dipakai, relatif jadi https situs, selain itu dibuang; hanya untuk satu event", () => {
  const S = "https://gowithdme.com";
  assert.equal(posterUrl("https://x.supabase.co/p.jpg", S), "https://x.supabase.co/p.jpg");
  assert.equal(posterUrl("assets/posters/a.jpg", S), "https://gowithdme.com/assets/posters/a.jpg");
  assert.equal(posterUrl("http://x/p.jpg", S), undefined);
  assert.equal(posterUrl("data:image/png;base64,AAAA", S), undefined);
  assert.equal(posterUrl(null, S), undefined);
  const one = buildPayload({ lang: "id", city: "Bandung", site: S, events: [{ ...ev("A", "a"), poster: "assets/posters/a.jpg" }] });
  assert.equal(one.image, "https://gowithdme.com/assets/posters/a.jpg");
  const none = buildPayload({ lang: "id", city: "Bandung", site: S, events: [ev("A", "a")] });
  assert.ok(!("image" in none));
  const many = buildPayload({ lang: "id", city: "Bandung", site: S, events: [{ ...ev("A", "a"), poster: "x.jpg" }, ev("B", "b")] });
  assert.ok(!("image" in many));
});

import { buildQueuePayload, whenWord } from "../supabase/functions/push-digest/digest.js";
const T = "2026-12-06";
const it = (kind, o = {}) => ({ kind, title: "Boomfest", slug: "boomfest", city: "Bandung", date: "2026-12-07", ...o });

test("whenWord: hari ini / besok / tanggal, id & en", () => {
  assert.equal(whenWord("id", "2026-12-06", T), "hari ini");
  assert.equal(whenWord("id", "2026-12-07", T), "besok");
  assert.equal(whenWord("en", "2026-12-07", T), "tomorrow");
  assert.equal(whenWord("id", "2026-12-09", T), "9 Des");
  assert.equal(whenWord("id", "2026-12-31", "2026-12-30"), "besok");   // lintas bulan
});
test("antrean: pengajuan disetujui -> halaman event, tag status", () => {
  const p = buildQueuePayload({ lang: "id", items: [it("status_ok")], today: T });
  assert.equal(p.title, "Eventmu sudah terbit");
  assert.equal(p.body, "Boomfest");
  assert.equal(p.url, "/id/e/boomfest?src=push");
  assert.equal(p.tag, "gwm-status");
  assert.equal(buildQueuePayload({ lang: "en", items: [it("status_ok", { title_en: "Boom" })], today: T }).title, "Your event is now live");
});
test("antrean: pengajuan ditolak memuat alasan admin, tujuan halaman ajukan", () => {
  const p = buildQueuePayload({ lang: "id", items: [it("status_no", { note: "Poster buram" })], today: T });
  assert.equal(p.title, "Pengajuan eventmu belum bisa terbit");
  assert.equal(p.body, "Boomfest · Poster buram");
  assert.equal(p.url, "/id/ajukan?src=push");
  assert.equal(buildQueuePayload({ lang: "id", items: [it("status_no")], today: T }).body, "Boomfest");   // tanpa alasan
});
test("antrean: pengingat satu event tersimpan (mulai besok / berakhir besok / terlambat satu hari)", () => {
  const a = buildQueuePayload({ lang: "id", items: [it("saved_start")], today: T });
  assert.equal(a.title, "Besok: Boomfest");
  assert.equal(a.body, "Bandung · 7 Des");
  assert.equal(a.url, "/id/e/boomfest?src=push");
  assert.equal(a.tag, "gwm-saved");
  const b = buildQueuePayload({ lang: "id", items: [it("saved_end", { date: "2026-12-01", end: "2026-12-07" })], today: T });
  assert.equal(b.title, "Berakhir besok: Boomfest");
  assert.equal(buildQueuePayload({ lang: "en", items: [it("saved_end", { date: "2026-12-01", end: "2026-12-07" })], today: T }).title, "Ends tomorrow: Boomfest");
  assert.equal(buildQueuePayload({ lang: "id", items: [it("saved_start")], today: "2026-12-07" }).title, "Hari ini: Boomfest");   // terkirim telat
});
test("antrean: banyak pengingat digabung jadi satu notifikasi ke daftar tersimpan", () => {
  const items = [1, 2, 3, 4].map((i) => it("saved_start", { title: "Konser " + i, slug: "k" + i }));
  const p = buildQueuePayload({ lang: "id", items, today: T });
  assert.equal(p.title, "4 event tersimpanmu segera tiba");
  assert.equal(p.body, "Konser 1 · Konser 2 · Konser 3 +1 lainnya");
  assert.equal(p.url, "/id/event?kat=tersimpan&src=push");
  assert.equal(buildQueuePayload({ lang: "en", items, today: T }).title, "4 saved events coming up");
});
test("antrean: kosong / tanpa slug / jenis tak dikenal -> null", () => {
  assert.equal(buildQueuePayload({ lang: "id", items: [], today: T }), null);
  assert.equal(buildQueuePayload({ lang: "id", items: [{ kind: "saved_start", title: "x" }], today: T }), null);
  assert.equal(buildQueuePayload({ lang: "id", items: [it("lain")], today: T }), null);
});
