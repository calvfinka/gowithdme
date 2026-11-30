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
  assert.equal(p.url, "/id/event?src=push");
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
