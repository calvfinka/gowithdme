// Halaman Pesan di aplikasi (PWA): badan dibatasi 430px, tetapi @media membaca lebar layar asli (mis. Chrome "Situs desktop" ~950px).
// Tanpa aturan html.gwm-app di pesan.css, layar >=820px memakai dua kolom desktop di dalam badan 430px dan kolom chat menciut (~44px).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../css/pesan.css", import.meta.url), "utf8");
const after = css.slice(css.lastIndexOf("html.gwm-app main.ms.page"));

test("pesan.css: di aplikasi selalu satu kolom, tanpa bergantung pada lebar layar", () => {
  assert.ok(css.includes("html.gwm-app main.ms.page"), "blok aplikasi hilang");
  const outsideMedia = after.split("@media")[0];
  for (const rule of [
    "html.gwm-app .mp{grid-template-columns:minmax(0,1fr)",
    "html.gwm-app .mp-main{display:none",
    "html.gwm-app .mp.has-t .mp-main{display:flex}",
    "html.gwm-app .mp.has-t .mp-side{display:none}",
    "html.gwm-app .mp-back{display:grid}",
  ]) assert.ok(outsideMedia.includes(rule), rule);
});
test("pesan.css: blok aplikasi di luar @media dan di bagian paling akhir berkas", () => {
  assert.ok(!/@media/.test(after), "blok aplikasi tidak boleh di dalam @media");
});
