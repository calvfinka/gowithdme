import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("pratinjau event: balance.css punya tampilan dua kolom desktop (acuan)", () => {
  const b = rd("css/balance.css");
  assert.match(b, /@media \(min-width:900px\)\{[^@]*#dBody:has\(>\.dp\)\{display:grid/);
});

test("pratinjau event di aplikasi: pwa-ui.css memaksa satu kolom, mengalahkan aturan desktop", () => {
  const p = rd("css/pwa-ui.css");
  assert.match(p, /html\.gwm-app #dBody:has\(>\.dp\)\{display:block\}/);
  assert.match(p, /html\.gwm-app #dBody:has\(>\.dp\)>\.dp\{position:relative;top:auto/);
  assert.match(p, /html\.gwm-app dialog#dlg:has\(#dBody>\.dp\)\{width:100%!important/);
  assert.match(p, /html\.gwm-app #dBody:has\(>\.dp\)>\.db\{padding:14px 18px/);
});

test("aturan satu kolom hanya berlaku di aplikasi (semua selektor diawali html.gwm-app)", () => {
  const p = rd("css/pwa-ui.css");
  const blok = p.slice(p.indexOf("Pratinjau event di aplikasi"));
  const rules = blok.split("\n").filter(l => /\{.*\}/.test(l) && !l.startsWith("/*"));
  assert.ok(rules.length >= 8);
  for (const r of rules) assert.ok(r.trimStart().startsWith("html.gwm-app"), "tanpa penanda aplikasi: " + r.slice(0, 60));
});
