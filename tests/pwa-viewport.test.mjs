import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
await import("../js/pwa-ui/viewport.js");
const V = globalThis.IB_PwaView;
const rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("zoomFor: layar HP normal tidak diubah", () => {
  assert.equal(V.zoomFor(412, 412), 1);
  assert.equal(V.zoomFor(430, 412), 1);   /* toleransi kecil */
});
test("zoomFor: mode Situs desktop (980px di layar ~412px) dikoreksi", () => {
  const z = V.zoomFor(980, 412);
  assert.ok(z > 2.3 && z < 2.4, String(z));
});
test("zoomFor: tablet / landscape / nilai rusak dibiarkan", () => {
  assert.equal(V.zoomFor(1280, 800), 1);
  assert.equal(V.zoomFor(0, 412), 1);
  assert.equal(V.zoomFor(NaN, NaN), 1);
  assert.equal(V.zoomFor(5000, 300), 3);  /* batas atas */
});
test("viewport menahan penciutan otomatis (minimum-scale=1) di sumber halaman", () => {
  assert.match(rd("src/_head.html"), /name="viewport" content="[^"]*minimum-scale=1/);
  assert.match(rd("src/_head.html"), /pwa-ui\/viewport\.js/);
});
test("CSS aplikasi: anti geser, anti pull-to-refresh, hanya di html.gwm-app", () => {
  const c = rd("css/pwa-ui.css");
  assert.match(c, /html\.gwm-app\{overflow-x:hidden/);
  assert.match(c, /overscroll-behavior-y:contain/);
  assert.match(c, /html\.gwm-app\.gwm-zoomed\{zoom:/);
  /* aturan baru tidak boleh bocor ke versi website */
  const tail = c.split("Penstabil tampilan aplikasi")[1];
  for (const line of tail.split("\n").filter(l => l.includes("{") && !l.startsWith("/*")))
    assert.ok(line.startsWith("html.gwm-app"), "bocor: " + line.slice(0, 60));
});
test("manifest: bisa dipasang di Android Chrome dan posisi tetap", () => {
  const m = JSON.parse(rd("manifest.webmanifest"));
  assert.equal(m.display, "standalone");
  assert.deepEqual(m.display_override, ["standalone"]);
  assert.equal(m.orientation, "portrait");
  assert.ok(m.name && m.short_name && m.start_url && m.theme_color);
  assert.ok(m.icons.some(i => i.sizes === "192x192"));
  assert.ok(m.icons.some(i => i.sizes === "512x512" && i.purpose === "maskable"));
});
