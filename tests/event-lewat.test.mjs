// SEO event lewat (tools/event_lewat.py): sitemap H+1, tambal halaman event lewat, rekomendasi.
// Logika murni dengan data rekaan; tidak memerlukan build.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const py = (code, input = "") => JSON.parse(execFileSync("python3", ["-c", code], { cwd: ROOT, input, encoding: "utf8" }));
const HEAD = `import sys,json;sys.path.insert(0,"tools");import event_lewat as E\n`;
const TODAY = "2026-12-07";
let n = 0;
const ev = (city, date, o = {}) => ({ slug: `e${++n}`, title: `Acara ${n}`, city, event_date: date, category: "konser", ...o });

test("sitemap: berakhir kemarin keluar (H+1), berakhir hari ini masih ada, halaman lain utuh", () => {
  const EV = [ev("Bandung", "2026-12-06", { slug: "kemarin" }), ev("Bandung", "2026-12-07", { slug: "hariini" }), ev("Bandung", "2026-12-01", { slug: "lama", end_date: "2026-12-07" }),
              ev("Bandung", "2027-01-10", { slug: "depan" }), ev("Bandung", "2026-11-01", { slug: "bulanlalu", end_date: "2026-11-02" })];
  const u = (p) => `<url><loc>https://gowithdme.com/${p}</loc></url>`;
  const xml = `<urlset>` + [u("id/"), u("id/kota/bandung"), ...["kemarin", "hariini", "lama", "depan", "bulanlalu"].flatMap((s) => [u(`id/e/${s}`), u(`en/e/${s}`)])].join("") + `</urlset>`;
  const r = py(HEAD + `d=json.load(sys.stdin);x,rm=E.sitemap_filter(d["x"],d["ev"],"${TODAY}");print(json.dumps({"x":x,"rm":rm}))`, JSON.stringify({ x: xml, ev: EV }));
  for (const s of ["kemarin", "bulanlalu"]) assert.ok(!r.x.includes(`/e/${s}<`), s + " harus keluar");
  for (const s of ["hariini", "lama", "depan"]) assert.ok(r.x.includes(`/id/e/${s}<`) && r.x.includes(`/en/e/${s}<`), s + " harus tetap");
  assert.ok(r.x.includes("https://gowithdme.com/id/</loc>") && r.x.includes("/id/kota/bandung<"));   // beranda + wilayah utuh
  assert.equal(r.rm.length, 4);
});

const recs = (e, EV, art = {}, reg = {}) => py(HEAD + `d=json.load(sys.stdin);art={k:set(v) for k,v in d["art"].items()};r=E.recommend(d["e"],d["ev"],"${TODAY}",art,d["reg"]);print(json.dumps([[x["slug"],w] for x,w in r]))`,
  JSON.stringify({ e, ev: EV, art, reg }));

test("rekomendasi: urutan artis > kota > kategori, maks 6, tanpa event lewat / diri sendiri", () => {
  const me = ev("Bandung", "2026-11-20", { slug: "me", category: "festival" });
  const A = ev("Surabaya", "2027-02-01", { slug: "A", category: "konser" });          // artis sama saja
  const C = ev("Bandung", "2027-03-01", { slug: "C", category: "konser" });           // kota sama saja
  const K = ev("Medan", "2026-12-20", { slug: "K", category: "festival" });           // kategori sama saja
  const past = ev("Bandung", "2026-12-06", { slug: "past", category: "festival" });   // lewat: tidak boleh muncul
  const today = ev("Medan", "2026-12-07", { slug: "today", category: "festival" });   // berakhir hari ini: masih mendatang
  const r = recs(me, [me, A, C, K, past, today], { me: ["x"], A: ["x"] });
  assert.deepEqual(r.map((x) => x[0]).slice(0, 3), ["A", "C", "today"]);              // artis, kota, lalu kategori (terdekat dulu)
  assert.deepEqual(r.map((x) => x[1][0]).slice(0, 3), ["artist", "city", "cat"]);
  assert.ok(!r.some((x) => x[0] === "past" || x[0] === "me"));
  const many = Array.from({ length: 12 }, () => ev("Bandung", "2027-01-01"));
  assert.equal(recs(me, [me, ...many]).length, 6);
});

test("rekomendasi: kurang dari 3 -> event terdekat di wilayah sama, lalu nasional", () => {
  const me = ev("Jembrana", "2026-11-20", { slug: "me", category: "pameran" });
  const reg = { jembrana: "Bali & Nusa Tenggara", denpasar: "Bali & Nusa Tenggara", badung: "Bali & Nusa Tenggara", medan: "Sumatera" };
  const d1 = ev("Denpasar", "2027-01-05", { slug: "d1", category: "konser" }), d2 = ev("Badung", "2027-01-09", { slug: "d2", category: "konser" });
  const m1 = ev("Medan", "2026-12-10", { slug: "m1", category: "konser" });
  const r = recs(me, [me, d1, d2, m1], {}, reg);
  assert.deepEqual(r.map((x) => [x[0], x[1][0]]), [["d1", "region"], ["d2", "region"], ["m1", "near"]]);   // wilayah dulu, nasional hanya untuk menggenapi 3
});

const PAGE = (l) => `<h1>T</h1><p class="end"><b>${l === "id" ? "Event ini sudah selesai digelar pada Sabtu, 21 Nov 2026." : "This event already took place on Sat, Nov 21, 2026."}</b> Edisi berikutnya belum.</p>`
  + `<dl></dl><p>d</p><p><a class="b" href="../event?e=x">Buka</a> <a class="b l" href="https://tiket.example/x" rel="noopener nofollow" target="_blank">${l === "id" ? "Beli tiket / info resmi" : "Tickets / official info"}</a></p>`
  + `<h2>${l === "id" ? "Event terkait" : "Related events"}</h2><ul><li><a href="z">Z</a></li></ul><p><a href="../event">Lihat semua event</a></p><p><small>n</small></p>`
  + `<script type="application/ld+json">{"@type": "Event", "eventStatus": "https://schema.org/EventScheduled"}</script>`;

for (const l of ["id", "en"]) {
  test(`tambal halaman (${l}): label, eventStatus, CTA, tanpa tiket, rekomendasi, idempoten`, () => {
    const r = py(HEAD + `l="${l}";h=sys.stdin.read();R=[({"slug":"a","title":"A","city":"Bandung","event_date":"2027-01-02"},["artist","city"]),({"slug":"b","title":"B","event_date":"2027-01-03"},["near"])];a,rep=E.patch_page(h,l,R);b,rep2=E.patch_page(a,l,R);print(json.dumps({"a":a,"same":a==b,"rep2":rep2}))`, PAGE(l));
    const t = { id: ["Event ini sudah selesai", "Lihat Event Lainnya", "Event berikutnya", "Event terkait"], en: ["This event has ended", "See Other Events", "Next events", "Related events"] }[l];
    assert.ok(r.a.includes(`<b>${t[0]}</b>`));
    assert.ok(r.a.includes(`href="../event">${t[1]}</a>`));
    assert.ok(r.a.includes(`<h2>${t[2]}</h2>`) && !r.a.includes(`<h2>${t[3]}</h2>`));   // blok lama diganti, tidak dobel
    assert.ok(r.a.includes(`"eventStatus": "https://schema.org/EventCompleted"`) && !r.a.includes("EventScheduled"));
    assert.ok(!/tiket\.example|Beli tiket|Tickets \/ official/.test(r.a));
    assert.ok(r.same && r.rep2.skip);                                                   // jalan dua kali = hasil sama
  });
}
