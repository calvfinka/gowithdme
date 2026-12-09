// Footer halaman SEO statis (tools/foot_seo.py). Jalankan `python3 tools/build.py` dulu agar halaman hasil build ada.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const list = (d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith(".html")).map((f) => `${d}/${f}`);

for (const l of ["id", "en"]) {
  test(`${l}: halaman jelajah, kota, bulan, dan detail event punya footer yang terbaca di akhir halaman`, () => {
    const pages = [`${l}/jelajah.html`, ...list(`${l}/kota`), ...list(`${l}/bulan`), ...list(`${l}/e`)];
    assert.ok(pages.length > 10);
    for (const p of pages) {
      const h = read(p);
      assert.equal((h.match(/<footer class="sf"/g) || []).length, 1, p);
      assert.ok(h.indexOf("</main>") < h.indexOf('<footer class="sf"'), `${p}: footer harus setelah </main>`);
      assert.ok(h.trimEnd().endsWith("</footer>\n</body></html>".trimEnd()) || /<\/footer>\s*<\/body><\/html>$/.test(h.trimEnd()), `${p}: footer jadi elemen terakhir`);
      for (const href of ["bantuan", "privacy", "terms", "https://docs.gowithdme.com/hak-cipta/kepemilikan/"]) assert.ok(h.includes(`href="${href.startsWith("http") ? href : (p.split("/").length === 3 ? "../" : "") + href}"`), `${p}: tautan ${href}`);
    }
  });
}

test("footer relevan: halaman kota hanya memuat tautan kota/bulan yang nyambung, detail event memuat event terkait", () => {
  const k = read("id/kota/jakarta.html"); const f = k.slice(k.indexOf('<footer class="sf"'));
  assert.ok(f.includes('href="../kota/jakarta"') && f.includes('href="../bulan/'));
  assert.ok(!f.includes("alat-") && !f.includes("pesan") && !f.includes("gunung"), "tidak menumpuk tautan situs lain");
  const e = read("id/e/5sos-jakarta-2026.html"); const g = e.slice(e.indexOf('<footer class="sf"'));
  assert.ok(g.includes("Event terkait") && g.includes('href="../kota/jakarta"'));
});

test("halaman pesan/chat tidak diberi footer (layar penuh)", () => {
  for (const p of ["src/pesan.html", "id/pesan.html", "en/pesan.html", "pesan.html"]) {
    if (!fs.existsSync(path.join(ROOT, p))) continue;
    const h = read(p);
    assert.ok(!h.includes('class="sf"') && !h.includes('class="foot"') && !h.includes("{{>foot}}"), p);
  }
});
