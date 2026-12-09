// Pengaman SEO Indonesia (tools/seo_id.py): judul/deskripsi unik, canonical, footer relevan, pesan tanpa footer, sitemap khusus Indonesia.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
test("seo_id: halaman kembar dibedakan, canonical diperbaiki, footer pesan dibuang, footer kota lain dilaporkan", () => {
  const r = spawnSync("python3", ["tests/seo_id_selftest.py"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const o = JSON.parse(r.stdout.trim().split("\n").pop());
  assert.match(o.b_title, /Festival X – GBK \| GoWithDME|Festival X – 2026-12-24 \| GoWithDME/);
  assert.ok(o.b_canon, "canonical halaman b harus ke alamat sendiri");
  assert.equal(o.pesan_footer, false, "halaman pesan tidak boleh berfooter");
  assert.ok(o.issues_before.some((x) => /footer memuat kota lain: bandung/.test(x)), "footer kota Jakarta yang memuat Bandung harus dilaporkan");
  assert.ok(!o.issues_after.some((x) => /kembar|canonical/.test(x)), "setelah diperbaiki tidak ada judul/deskripsi kembar atau canonical salah");
});
test("sitemap-id.xml: hanya halaman /id/, tanpa /en/ dan tanpa halaman noindex (bila sudah dibangun)", () => {
  const f = path.join(ROOT, "sitemap-id.xml");
  if (!fs.existsSync(f)) return;
  const locs = [...fs.readFileSync(f, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length > 0);
  for (const u of locs) {
    assert.match(u, /^https:\/\/[^/]+\/id\//, u);
    assert.ok(!/\/id\/(pesan|login|ajukan|profil|tiket)$/.test(u), u);
  }
  assert.equal(new Set(locs).size, locs.length, "tidak boleh ada URL ganda");
});
