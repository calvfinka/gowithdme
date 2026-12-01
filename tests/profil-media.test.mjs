import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
await import("../js/profil-media-core.js");
const C = globalThis.IB_ProfilMediaCore;
const rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("mode: ganti foto/header hanya di aplikasi terpasang dan hanya profil sendiri", () => {
  assert.equal(C.mode({ mine: true, isApp: true }), "edit");
  assert.equal(C.mode({ mine: true, isApp: false }), "app");     // browser: hanya petunjuk
  assert.equal(C.mode({ mine: false, isApp: true }), "none");    // profil orang lain
  assert.equal(C.mode(), "none");
});

test("checkFile: tipe dan ukuran", () => {
  assert.equal(C.checkFile("image/jpeg", 1000), null);
  assert.equal(C.checkFile("image/png", 5 * 1048576), null);
  assert.equal(C.checkFile("application/pdf", 1000), "type");
  assert.equal(C.checkFile("image/jpeg", 0), "type");
  assert.equal(C.checkFile("image/jpeg", 11 * 1048576), "big");
});

test("fit: gambar selalu menutup kanvas penuh, tanpa celah", () => {
  for (const [nw, nh, W, H] of [[4000, 3000, 1200, 400], [800, 2400, 256, 256], [300, 300, 1200, 400]]) {
    for (const z of [1, 2.5, 4]) {
      for (const [x, y] of [[0, 0], [-99999, -99999], [99999, 99999], [-50, -20]]) {
        const f = C.fit(nw, nh, W, H, z, x, y);
        assert.ok(f.w >= W - 1e-6 && f.h >= H - 1e-6, "menutup kanvas");
        assert.ok(f.x <= 0 && f.x + f.w >= W - 1e-6, "tanpa celah kiri/kanan");
        assert.ok(f.y <= 0 && f.y + f.h >= H - 1e-6, "tanpa celah atas/bawah");
      }
    }
  }
});

test("fit: zoom dijepit 1..4", () => {
  assert.equal(C.fit(1000, 1000, 256, 256, 0.2, 0, 0).z, 1);
  assert.equal(C.fit(1000, 1000, 256, 256, 99, 0, 0).z, 4);
});

test("centered dan zoomTo menjaga titik pusat", () => {
  const c = C.centered(2000, 1000, 1200, 400);
  const f = C.fit(2000, 1000, 1200, 400, 1, c.x, c.y);
  assert.ok(Math.abs(f.x - c.x) < 1e-6 && Math.abs(f.y - c.y) < 1e-6);
  const z = C.zoomTo(2000, 1000, 1200, 400, 1, 2, c.x, c.y);
  const mid0 = (600 - f.x) / f.s, mid1 = (600 - z.x) / z.s;     // titik gambar di tengah kanvas
  assert.ok(Math.abs(mid0 - mid1) < 1e-6);
});

test("pathFor dan urlOk: hanya folder akun sendiri pada bucket yang tepat", () => {
  const uid = "11111111-2222-3333-4444-555555555555";
  assert.equal(C.pathFor("cover", uid, 7, "webp"), uid + "/cover-7.webp");
  assert.equal(C.pathFor("avatar", uid, 7, "jpg"), uid + "/avatar-7.jpg");
  const base = "https://x.supabase.co/storage/v1/object/public/";
  assert.ok(C.urlOk("cover", uid, base + "profile-covers/" + uid + "/cover-7.webp"));
  assert.ok(C.urlOk("avatar", uid, base + "profile-photos/" + uid + "/avatar-7.webp"));
  assert.ok(!C.urlOk("cover", uid, base + "profile-photos/" + uid + "/a.webp"));      // bucket salah
  assert.ok(!C.urlOk("cover", uid, base + "profile-covers/orang-lain/cover.webp"));   // folder orang lain
  assert.ok(!C.urlOk("cover", uid, "http://x/storage/v1/object/public/profile-covers/" + uid + "/a.webp"));
});

test("teks: id dan en lengkap, kunci sama", () => {
  assert.deepEqual(Object.keys(C.T.id).sort(), Object.keys(C.T.en).sort());
  assert.match(C.t("id", "app_only"), /aplikasi/i);
  assert.match(C.t("en", "app_only"), /app/i);
});

test("SQL: bucket, kebijakan folder sendiri, dan set_my_cover memvalidasi alamat", () => {
  const q = rd("supabase/patch_foto_header.sql");
  assert.match(q, /add column if not exists cover_url text/);
  assert.match(q, /'profile-covers', 'profile-covers', true, 1048576, array\['image\/webp','image\/jpeg'\]/);
  for (const k of ["lihat", "unggah", "hapus"]) assert.match(q, new RegExp("header profil: " + k + " milik sendiri"));
  assert.match(q, /foldername\(name\)\)\[1\] = auth\.uid\(\)::text/);
  assert.match(q, /storage\/v1\/object\/public\/profile-covers\//);
  assert.match(q, /revoke all on function public\.set_my_cover\(text\) from public, anon/);
  assert.match(q, /grant execute on function public\.set_my_cover\(text\) to authenticated/);
  assert.match(q, /'cover_url',pr\.cover_url/);
});

test("schema_profil.sql ikut mengembalikan cover_url (tidak menimpa patch)", () => {
  const q = rd("supabase/schema_profil.sql");
  assert.match(q, /alter table profiles add column if not exists cover_url text/);
  assert.match(q, /'cover_url',pr\.cover_url/);
});

test("profil.js: header memakai cover_url dan tombol kamera hanya untuk profil sendiri", () => {
  const j = rd("js/profil.js");
  assert.match(j, /d\.cover_url\?' has-img'/);
  assert.match(j, /if\(d\.mine\)h\+='<span class="pf-cover-tag">[^;]*mediaBtn\("cover"/);
  assert.match(j, /\(d\.mine\?mediaBtn\("avatar"/);
  assert.match(j, /addEventListener\("pf-media"/);
});

test("profil-media.js: pengaman aplikasi, batas ukuran, dan pembersihan berkas lama", () => {
  const j = rd("js/profil-media.js");
  assert.match(j, /classList\.contains\("gwm-app"\)/);
  assert.match(j, /C\.mode\(\{mine:true,isApp:isApp\(\)\}\)!=="edit"/);
  assert.match(j, /C\.MAX_OUT/);
  assert.match(j, /urlOk\(kind,id,url\)/);
  assert.match(j, /function clean\(/);
});

test("halaman profil memuat core sebelum profil.js, dan profil-media.js sesudahnya (src + id + en)", () => {
  for (const f of ["src/profil.html", "id/profil.html", "en/profil.html"]) {
    const h = rd(f);
    const i = n => h.indexOf("../js/" + n + ".js");
    assert.ok(i("profil-media-core") > i("profil-core"), f);
    assert.ok(i("profil-media-core") < i("profil") || h.indexOf("../js/profil.js") > i("profil-media-core"), f);
    assert.ok(h.indexOf("../js/profil-media.js") > h.indexOf("../js/profil.js"), f);
  }
});
