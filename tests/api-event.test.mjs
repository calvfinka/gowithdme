// Uji API Event Tahap 0: api/v1 sesuai data, tidak membocorkan kolom privat, atribusi ada.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const J = (p) => JSON.parse(readFileSync(path.join(root, p), "utf8"));
const FORBIDDEN = ["poster_url", "extra_posters", "contact_wa", "source_ig", "affiliate_note", "boost_score",
  "sponsor_label", "is_featured", "featured_until", "is_community", "status", "created_at", "published_at", "rundown", "quota", "city_id"];

test("api/v1 sesuai data/events.json (gen_api --check)", () => {
  const r = spawnSync("python3", ["tools/gen_api.py", "--check"], { cwd: root, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("daftar event: jumlah, urutan, kolom publik saja", () => {
  const src = J("data/events.json").filter((e) => e.status === "published" && !e.is_community);
  const api = J("api/v1/events.json");
  assert.equal(api.data.length, src.length);
  assert.equal(api.meta.count, src.length);
  const dates = api.data.map((e) => e.event_date);
  assert.deepEqual(dates, [...dates].sort());
  for (const e of api.data) {
    for (const k of FORBIDDEN) assert.ok(!(k in e), `kolom privat bocor: ${k}`);
    assert.match(e.url, /^https:\/\/gowithdme\.com\/id\/e\/[a-z0-9-]+$/);
    assert.match(e.url_en, /^https:\/\/gowithdme\.com\/en\/e\/[a-z0-9-]+$/);
  }
  assert.ok(!JSON.stringify(api).includes("supabase.co/storage"), "tautan poster Supabase tidak boleh ikut");
});

test("atribusi wajib ada di semua respons", () => {
  const files = ["api/v1/index.json", "api/v1/events.json"];
  const dir = path.join(root, "api/v1/events");
  for (const n of readdirSync(dir)) files.push("api/v1/events/" + n);
  for (const f of files) {
    const m = J(f).meta;
    assert.equal(m.attribution.required, true, f);
    assert.match(m.attribution.text, /GoWithDME/, f);
    assert.equal(m.attribution.url, "https://gowithdme.com", f);
    assert.match(m.terms, /^https:\/\/docs\.gowithdme\.com\//, f);
  }
});

test("satu berkas per event, isinya sama dengan daftar, tanpa berkas nyasar", () => {
  const api = J("api/v1/events.json").data;
  const dir = path.join(root, "api/v1/events");
  const names = readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
  assert.deepEqual(names, api.map((e) => e.slug + ".json").sort());
  for (const e of api) assert.deepEqual(J(`api/v1/events/${e.slug}.json`).data, e);
});

test("_headers memberi CORS terbuka untuk /api/*", () => {
  assert.ok(existsSync(path.join(root, "_headers")));
  assert.match(readFileSync(path.join(root, "_headers"), "utf8"), /\/api\/\*[\s\S]*Access-Control-Allow-Origin: \*/);
});
