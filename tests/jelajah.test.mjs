// Halaman jelajah per kota/bulan (tools/jelajah.py) dan pembaca harga (tools/harga.py).
// Bagian 1: logika murni dengan data rekaan (tanpa build). Bagian 2: halaman hasil build di repo (jalankan `python3 tools/build.py` dulu).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const py = (code, input = "") => JSON.parse(execFileSync("python3", ["-c", code], { cwd: ROOT, input, encoding: "utf8" }));
const HEAD = `import sys,json,html,re;sys.path.insert(0,"tools");import jelajah,harga\n`;
const NOW = "2026-12-01";
let n = 0;
const ev = (city, date, o = {}) => ({ slug: `e${++n}`, title: `Acara ${n}`, city, event_date: date, category: "konser", created_at: "2026-11-20", ...o });
const many = (city, date, k, o = {}) => Array.from({ length: k }, () => ev(city, date, o));
const plan = (EV) => py(HEAD + `EV=json.load(sys.stdin);P=jelajah.plan(EV,"${NOW}");print(json.dumps({"kota":{k:{"name":v["name"],"up":len(v["up"]),"past":len(v["past"]),"all":len(v["all"])} for k,v in P["kota"].items()},"bulan":{k:len(v) for k,v in P["bulan"].items()},"kombi":{"|".join(k):len(v) for k,v in P["kombi"].items()}}))`, JSON.stringify(EV));

// ---------- pembaca harga ----------
test("harga: singkatan k/rb/juta, pemisah ribuan, IDR, rentang", () => {
  const kasus = { "Mulai Dari Rp25k - Rp35k": 25000, "Mulai Dari Rp135k": 135000, "Mulai Rp. 170,000 - Rp. 650,000": 170000, "Mulai sekitar Rp1,2 juta (cek situs resmi)": 1200000,
    "Mulai Rp50-125k": 50000, "Presale 1: Rp195 rb (12 Day Pass)": 195000, "Rp325K-1.000K": 325000, "Rp500 rb - Rp35 juta": 500000, "Rp550K-Rp2500K": 550000,
    "Mulai 82.000": 82000, "Mulai Dari IDR 35.000 - IDR 65.000": 35000, "Tersedia Mulai  Dari  110K-255": 110000, "Rp. 50.000": 50000, "Rp95.000 – Rp155.000": 95000,
    "ROYAL BOX – IDR 4,450,000 VVIP – IDR 3,850,000 CAT 5 (Restricted) – IDR 1,250,000": 1250000, "Mulai Rp 275.000-Rp4500.000": 275000 };
  const r = py(HEAD + `print(json.dumps({k:harga.price_num(k) for k in json.load(sys.stdin)}))`, JSON.stringify(Object.keys(kasus)));
  for (const [k, v] of Object.entries(kasus)) assert.equal(r[k], v, k);
});
test("harga: gratis = 0; tidak jelas = null, bukan tebakan", () => {
  const ks = ["Gratis", "Gratis (RSVP) – kuota habis", "FREE entry", "Info menyusul", "Terjual habis (show 16 Jan)", "Rp50", "12 Day Pass", "", "Rp250.000 (5K) – Rp350.000 (10K)"];
  const r = py(HEAD + `print(json.dumps([harga.price_num(k) for k in json.load(sys.stdin)]))`, JSON.stringify(ks));
  assert.deepEqual(r, [0, 0, 0, null, null, null, null, null, 250000]);   // "(5K)" = jarak lari, bukan harga
});
test("harga: price_num(None) aman", () => assert.equal(py(HEAD + `print(json.dumps(harga.price_num(None)))`), null));

// ---------- rencana halaman ----------
test("plan: kota butuh >=3 event mendatang, atau >=5 event seluruhnya (arsip) supaya alamat stabil", () => {
  const EV = [...many("Tiga", "2026-12-10", 3), ...many("Dua", "2026-12-10", 2), ...many("DuaArsip", "2026-12-10", 2), ...many("DuaArsip", "2026-11-10", 3), ...many("Empat", "2026-12-10", 1), ...many("Empat", "2026-11-10", 3)];
  const P = plan(EV);
  assert.deepEqual(Object.keys(P.kota).sort(), ["duaarsip", "tiga"]);
  assert.equal(P.kota.duaarsip.up, 2); assert.equal(P.kota.duaarsip.past, 3);
});
test("plan: nama kota jadi alamat ASCII dan tidak bertabrakan", () => {
  const P = plan([...many("Tangerang Selatan", "2026-12-10", 3), ...many("Dénpasar", "2026-12-11", 3), ...many("Bogor", "2026-12-12", 3), ...many("bogor", "2026-12-13", 3)]);
  assert.ok(P.kota["tangerang-selatan"]); assert.ok(P.kota.denpasar);
  assert.equal(Object.keys(P.kota).filter((k) => k === "bogor").length, 1);
});
test("plan: bulan butuh >=5 event, bulan lewat tidak dibuat, acara lintas bulan masuk keduanya", () => {
  const EV = [...many("X", "2026-12-05", 4), ev("X", "2026-12-30", { end_date: "2027-01-02" }), ...many("X", "2027-01-10", 4), ...many("X", "2026-11-10", 9)];
  const P = plan(EV);
  assert.deepEqual(Object.keys(P.bulan).sort(), ["2026-12", "2027-01"]);
  assert.equal(P.bulan["2026-12"], 5); assert.equal(P.bulan["2027-01"], 5);   // 4 + 1 lintas bulan
});
test("plan: kota+bulan butuh >=3 event dan halaman kotanya harus ada", () => {
  const EV = [...many("Ramai", "2026-12-05", 3), ...many("Ramai", "2027-01-05", 2), ...many("Sepi", "2026-12-06", 2)];
  const P = plan(EV);
  assert.deepEqual(Object.keys(P.kombi), ["ramai|2026-12"]);
  assert.equal(P.kota.sepi, undefined);
});
test("plan: data cacat diabaikan tanpa error; event tanpa kota tetap dihitung di bulan", () => {
  const EV = [{ title: "tanpa slug", city: "X", event_date: "2026-12-05" }, { slug: "a", city: "X", event_date: "2026-12-05" }, ev("", "2026-12-05"), ev(null, "2026-12-06"), ...many("", "2026-12-07", 3)];
  const P = plan(EV);
  assert.deepEqual(P.kota, {}); assert.equal(P.bulan["2026-12"], 5);
});
test("plan: kosong -> tidak ada halaman", () => assert.deepEqual(plan([]), { kota: {}, bulan: {}, kombi: {} }));

// ---------- render ----------
const RENDER = HEAD + `
EV=json.load(sys.stdin)
c=jelajah.Ctx("/tidak-ada","https://x.test",lambda x:html.escape(str(x),quote=True),lambda l,d:d,{"id":{"konser":"Konser","pameran":"Pameran"},"en":{"konser":"Concert","pameran":"Exhibition"}},harga.price_num)
P=jelajah.plan(EV,"${NOW}")
out={}
for l in ("id","en"):
    for s in P["kota"]: out[f"{l}/kota/{s}"]=jelajah.render(c,l,P,"kota",s,P["now"])
    for k in P["bulan"]: out[f"{l}/bulan/{k}"]=jelajah.render(c,l,P,"bulan",k,P["now"])
    for k in P["kombi"]: out[f"{l}/kombi/{k[0]}-{k[1]}"]=jelajah.render(c,l,P,"kombi",k,P["now"])
    out[f"{l}/hub"]=jelajah.render(c,l,P,"hub",None,P["now"])
print(json.dumps(out))`;
const jsonld = (h) => JSON.parse(/application\/ld\+json">(.+?)<\/script>/s.exec(h)[1]);
const node = (h, t) => (jsonld(h)["@graph"] || []).find((x) => x["@type"] === t);
const FIX = [
  ev("Bandung", "2026-12-05", { title: "A&B <Fest>", price_label: "Mulai Dari Rp25k - Rp35k", title_en: "A&B Fest EN" }),
  ev("Bandung", "2026-12-10", { price_label: "Gratis" }), ev("Bandung", "2026-12-12", { price_label: "Rp95.000", category: "pameran" }),
  ev("Bandung", "2026-11-20", {}), ev("Solo", "2026-11-01", {}), ev("Solo", "2026-11-02", {}), ev("Solo", "2026-11-03", {}), ev("Solo", "2026-11-04", {}), ev("Solo", "2026-11-05", {}),
  ev("Solo", "2026-12-20", { price_label: "Info menyusul" }), ev("Solo", "2026-12-21", {}),
];
test("render: halaman kota lengkap dan benar (canonical, hreflang, JSON-LD, escape HTML, harga terendah)", () => {
  const R = py(RENDER, JSON.stringify(FIX));
  const h = R["id/kota/bandung"];
  assert.ok(h.includes('<link rel="canonical" href="https://x.test/id/kota/bandung">'));
  for (const x of ['hreflang="id" href="https://x.test/id/kota/bandung"', 'hreflang="en" href="https://x.test/en/kota/bandung"', 'hreflang="x-default" href="https://x.test/id/kota/bandung"']) assert.ok(h.includes(x), x);
  assert.ok(h.includes("A&amp;B &lt;Fest&gt;") && !h.replace(/<script.*?<\/script>/gs, "").includes("<Fest>"), "judul di-escape di HTML");
  assert.match(h, /Ada 3 event mendatang di Bandung: 2 konser, 1 pameran\./);
  assert.match(h, /1 di antaranya gratis\./);
  assert.match(h, /Harga tiket terendah yang tercantum: Rp25\.000 \(A&amp;B/, "25k = Rp25.000 adalah yang terendah, bukan 95.000");
  assert.equal((node(h, "ItemList").itemListElement || []).length, 3);
  for (const t of ["CollectionPage", "BreadcrumbList", "FAQPage"]) assert.ok(node(h, t), t);
  assert.ok(!/\bNone\b|undefined|\bnan\b|\{\{/i.test(h.replace(/<style>.*?<\/style>/s, "")));
});
test("render: judul berisi </script> atau tanda kutip tidak merusak halaman maupun JSON-LD", () => {
  const jahat = [ev("Aman", "2026-12-05", { title: '</script><img src=x onerror=alert(1)> "q" \'s' }), ...many("Aman", "2026-12-06", 2)];
  const h = py(RENDER, JSON.stringify(jahat))["id/kota/aman"];
  assert.equal((h.match(/<\/script>/g) || []).length, 1, "hanya satu penutup script (milik JSON-LD)");
  assert.ok(!/<img src=x/.test(h.replace(/<script.*?<\/script>/gs, "")), "tag sisipan tidak lolos ke HTML (di JSON-LD hanya teks: </ sudah dinetralkan)");
  assert.ok(jsonld(h)["@graph"].length >= 3, "JSON-LD tetap valid");
});
test("render: halaman bahasa Inggris memakai title_en dan teks Inggris", () => {
  const h = py(RENDER, JSON.stringify(FIX))["en/kota/bandung"];
  assert.ok(h.includes('<html lang="en">') && h.includes("Events &amp; Concerts in Bandung") && h.includes("A&amp;B Fest EN"));
  assert.match(h, /There are 3 upcoming events in Bandung: 2 concerts, 1 exhibition\./);
  assert.ok(h.includes("Lowest listed ticket price: Rp25.000"));
});
test("render: kota tanpa event mendatang tidak menyajikan event lama sebagai mendatang (tanpa FAQ/ItemList)", () => {
  const EV = [...many("Lama", "2026-11-01", 5), ...many("Lama", "2026-11-02", 1)];
  const h = py(RENDER, JSON.stringify(EV))["id/kota/lama"];
  assert.ok(h.includes("Belum ada event mendatang"));
  assert.equal(node(h, "ItemList"), undefined); assert.equal(node(h, "FAQPage"), undefined);
  assert.ok(!h.includes("<em>selesai</em>"), "daftar 'Baru berlalu' tidak mengulang label selesai");
});
test("render: bulan memuat event yang sudah selesai dengan label, dan kota terbanyak", () => {
  const EV = [...many("Jakarta", "2026-12-01", 4), ...many("Bandung", "2026-12-20", 2), ev("Bogor", "2026-12-25")];
  EV[0].event_date = "2026-12-01"; EV[0].end_date = "2026-12-01";   // berakhir 1 Des; "sekarang" 1 Des -> masih berlangsung
  EV[1].event_date = "2026-11-30"; EV[1].end_date = "2026-12-01";   // lintas bulan, masih berlangsung
  EV[2].event_date = "2026-12-01"; EV[2].end_date = "2026-12-01";
  EV[3].event_date = "2026-12-01"; EV[3].end_date = "2026-11-30";   // data cacat: berakhir sebelum mulai -> dianggap selesai
  const R = py(RENDER, JSON.stringify(EV)); const h = R["id/bulan/2026-12"];
  assert.match(h, /Kota dengan event terbanyak: Jakarta \(4\), Bandung \(2\)\./);   // Bogor (1) tidak disebut
  assert.ok(h.includes("<em>selesai</em>"));
  assert.ok(h.includes('href="../kota/jakarta-2026-12"'));
});
test("render: 'kota terbanyak' hanya muncul bila ada kota dengan >=2 event", () => {
  const sama = py(RENDER, JSON.stringify([ev("A", "2026-12-05"), ev("B", "2026-12-06"), ev("C", "2026-12-07"), ev("D", "2026-12-08"), ev("E", "2026-12-09")]))["id/bulan/2026-12"];
  assert.ok(!sama.includes("terbanyak"), "semua kota hanya 1 event: kalimat itu tidak bermakna");
  const unggul = py(RENDER, JSON.stringify([...many("A", "2026-12-05", 2), ev("B", "2026-12-06"), ev("C", "2026-12-07"), ev("D", "2026-12-08")]))["id/bulan/2026-12"];
  assert.match(unggul, /Kota dengan event terbanyak: A \(2\)\./);
});
test("render: hub memuat semua halaman dengan alamat relatif yang benar", () => {
  const R = py(RENDER, JSON.stringify([...many("Jakarta", "2026-12-05", 6)]));
  const h = R["id/hub"];
  assert.ok(h.includes('href="kota/jakarta"') && h.includes('href="bulan/2026-12"') && h.includes('href="kota/jakarta-2026-12"'));
  assert.ok(h.includes('<a href="./">GoWithDME</a>'));
});

// ---------- hasil build ----------
const built = fs.existsSync(path.join(ROOT, "id/jelajah.html"));
const bt = built ? test : test.skip;
const list = (l, d) => fs.readdirSync(path.join(ROOT, l, d)).filter((f) => f.endsWith(".html")).sort();
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const pages = () => ["id", "en"].flatMap((l) => [`${l}/jelajah.html`, ...list(l, "kota").map((f) => `${l}/kota/${f}`), ...list(l, "bulan").map((f) => `${l}/bulan/${f}`)]);

bt("build: kedua bahasa punya himpunan halaman yang sama dan tidak kosong", () => {
  assert.deepEqual(list("id", "kota"), list("en", "kota")); assert.deepEqual(list("id", "bulan"), list("en", "bulan"));
  assert.ok(list("id", "kota").length >= 3 && list("id", "bulan").length >= 1);
});
bt("build: tiap halaman punya canonical sendiri, hreflang lengkap, JSON-LD valid, dan ada di sitemap", () => {
  const sm = read("sitemap-semua.xml");  // daftar lengkap; sitemap.xml hanya homepage + 6 halaman utama
  for (const f of pages()) {
    const h = read(f); const l = f.slice(0, 2); const url = "https://gowithdme.com/" + f.replace(/\.html$/, "");
    assert.ok(h.includes(`<link rel="canonical" href="${url}">`), f + " canonical");
    assert.ok(h.includes(`hreflang="id" href="${url.replace("/en/", "/id/")}"`) && h.includes(`hreflang="en" href="${url.replace("/id/", "/en/")}"`), f + " hreflang");
    assert.ok(node(h, "CollectionPage") && node(h, "BreadcrumbList"), f + " JSON-LD");
    assert.ok(sm.includes(`<loc>${url}</loc>`), f + " ada di sitemap");
    assert.ok(!/\bNone\b|undefined|\{\{|\bnan\b/.test(h.replace(/<style>.*?<\/style>/s, "")), f + " tanpa sisa templat");
    assert.equal(h.includes(`<html lang="${l}">`), true);
  }
});
bt("build: semua tautan internal di halaman jelajah mengarah ke berkas yang ada", () => {
  const exists = (rel) => { const p = path.join(ROOT, rel); return fs.existsSync(p) || fs.existsSync(p + ".html") || (fs.existsSync(p) && fs.statSync(p).isDirectory()); };
  for (const f of pages()) {
    const dir = path.dirname(f); const h = read(f);
    for (const m of h.matchAll(/<a [^>]*href="([^"]+)"/g)) {
      const href = m[1].split("#")[0].split("?")[0]; if (!href || /^(https?:|mailto:)/.test(href)) continue;
      const target = path.normalize(path.join(dir, href));
      assert.ok(exists(target) || exists(path.join(target, "index.html")), `${f} -> ${href}`);
    }
  }
});
bt("build: tidak ada halaman tipis (kota/bulan/kombinasi memenuhi ambang kecuali kota arsip)", () => {
  for (const f of pages().filter((x) => !x.endsWith("jelajah.html"))) {
    const h = read(f); const items = (h.match(/<li><(?:img|div)/g) || []).length;
    const isCity = /\/kota\/[a-z-]+\.html$/.test(f) && !/-\d{4}-\d{2}\.html$/.test(f);
    assert.ok(items >= (isCity ? 3 : 3), `${f} hanya ${items} item`);
  }
});
bt("build: halaman event menautkan ke kota/bulannya dan tautannya ada", () => {
  const h = read("id/e/amerta-rasa-2026.html");
  assert.ok(h.includes('href="../kota/bandung"') && h.includes('href="../bulan/2026-12"'));
  assert.ok(fs.existsSync(path.join(ROOT, "id/kota/bandung.html")) && fs.existsSync(path.join(ROOT, "id/bulan/2026-12.html")));
});
bt("build: hub Jelajah event tetap tertaut (lewat Peta Situs di footer)", () => {
  assert.ok(read("id/about.html").includes('<a href="sitemap">'));
  assert.ok(/<a href="jelajah">/.test(read("id/sitemap.html")));
  assert.ok(/<a href="jelajah">/.test(read("en/sitemap.html")));
});
bt("build: harga di JSON-LD event masuk akal (0 atau >=1000 rupiah), tidak lagi 25 untuk Rp25k", () => {
  let cek = 0;
  for (const f of fs.readdirSync(path.join(ROOT, "id/e")).filter((x) => x.endsWith(".html"))) {
    const h = read("id/e/" + f);
    for (const m of h.matchAll(/application\/ld\+json">(.+?)<\/script>/gs)) {
      const j = JSON.parse(m[1]);
      for (const x of j["@graph"] || [j]) if (x["@type"] === "Event" && x.offers && typeof x.offers.price === "number") { cek++; assert.ok(x.offers.price === 0 || x.offers.price >= 1000, `${f}: price ${x.offers.price}`); }
    }
  }
  assert.ok(cek > 100, "ada cukup halaman yang dicek: " + cek);
});
