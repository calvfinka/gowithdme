/* Foto profil dan header: bagian murni (tanpa DOM) supaya bisa diuji di tests/profil-media.test.mjs.
   Mengganti foto/header hanya boleh di aplikasi terpasang (html.gwm-app); di browser pengguna diberi petunjuk memasang aplikasi. */
(function (root) {
"use strict";
var SPEC = {
  avatar: { w: 256,  h: 256, bucket: "profile-photos", rpc: "set_my_avatar", field: "avatar_url" },
  cover:  { w: 1200, h: 400, bucket: "profile-covers", rpc: "set_my_cover",  field: "cover_url" }
};
var MAX_IN = 10 * 1048576;     /* gambar asli yang boleh dipilih */
var MAX_OUT = 1000000;         /* hasil unggahan; bucket membatasi 1 MB */
var QUALITY = [0.88, 0.8, 0.7, 0.6, 0.5];
var TYPES = /^image\/(jpeg|png|webp|gif|heic|heif)$/i;

/* "edit" = boleh ganti sekarang; "app" = hanya lewat aplikasi (tampilkan petunjuk); "none" = bukan profil sendiri */
function mode(o) {
  o = o || {};
  if (!o.mine) return "none";
  return o.isApp ? "edit" : "app";
}
function checkFile(type, size) {
  if (!TYPES.test(String(type || ""))) return "type";
  if (!(size > 0)) return "type";
  if (size > MAX_IN) return "big";
  return null;
}
/* Skala agar gambar menutup kanvas penuh (tanpa celah), lalu posisi dijepit. z = zoom pengguna (1..4). */
function fit(nw, nh, W, H, z, x, y) {
  z = Math.min(4, Math.max(1, +z || 1));
  var s = Math.max(W / nw, H / nh) * z, w = nw * s, h = nh * s;
  x = Math.min(0, Math.max(W - w, +x || 0));
  y = Math.min(0, Math.max(H - h, +y || 0));
  return { s: s, w: w, h: h, x: x, y: y, z: z };
}
function centered(nw, nh, W, H) {
  var s = Math.max(W / nw, H / nh);
  return { x: (W - nw * s) / 2, y: (H - nh * s) / 2 };
}
/* Zoom mengikuti titik pusat kanvas */
function zoomTo(nw, nh, W, H, oldZ, newZ, x, y) {
  var a = fit(nw, nh, W, H, oldZ, x, y), b = fit(nw, nh, W, H, newZ, 0, 0);
  var k = b.s / a.s, cx = W / 2, cy = H / 2;
  return fit(nw, nh, W, H, newZ, cx - (cx - a.x) * k, cy - (cy - a.y) * k);
}
function pathFor(kind, uid, ts, ext) {
  return uid + "/" + kind + "-" + ts + "." + (ext === "jpg" ? "jpg" : "webp");
}
/* Alamat publik yang boleh disimpan: harus berada di folder akun sendiri pada bucket yang tepat (cermin cek di SQL). */
function urlOk(kind, uid, url) {
  var S = SPEC[kind]; if (!S || !uid) return false;
  url = String(url || "");
  return /^https:\/\//.test(url) && url.indexOf("/storage/v1/object/public/" + S.bucket + "/" + uid + "/") !== -1;
}

var T = {
  id: {
    cover_edit: "Ganti header", av_edit: "Ganti foto profil",
    pick: "Pilih gambar", remove: "Hapus", cancel: "Batal", save: "Simpan", saving: "Menyimpan…", zoom: "Perbesar",
    t_av: "Foto profil", t_cv: "Header profil",
    app_only: "Foto profil dan header hanya bisa diganti lewat aplikasi GoWithDME. Pasang dulu dari menu ⋮ di browser (Instal aplikasi / Tambahkan ke layar utama), lalu buka dari ikon aplikasinya.",
    bad_type: "Pilih berkas gambar (JPG, PNG, atau WebP).", big: "Gambar terlalu besar. Maksimal 10 MB.", read_err: "Gambar tidak bisa dibaca. Coba gambar lain.",
    ok_av: "Foto profil diperbarui.", ok_cv: "Header diperbarui.", gone_av: "Foto profil dihapus.", gone_cv: "Header dihapus.",
    fail: "Gagal menyimpan. Coba lagi.", need_sql: "Jalankan dulu supabase/patch_foto_header.sql.", hint_av: "Geser dan perbesar agar wajahmu pas di lingkaran.", hint_cv: "Geser dan perbesar untuk mengatur bagian yang tampil."
  },
  en: {
    cover_edit: "Change header", av_edit: "Change profile photo",
    pick: "Choose image", remove: "Remove", cancel: "Cancel", save: "Save", saving: "Saving…", zoom: "Zoom",
    t_av: "Profile photo", t_cv: "Profile header",
    app_only: "You can only change your profile photo and header in the GoWithDME app. Install it first from your browser's ⋮ menu (Install app / Add to Home screen), then open it from its icon.",
    bad_type: "Choose an image file (JPG, PNG, or WebP).", big: "That image is too large. Maximum 10 MB.", read_err: "We couldn't read that image. Try another one.",
    ok_av: "Profile photo updated.", ok_cv: "Header updated.", gone_av: "Profile photo removed.", gone_cv: "Header removed.",
    fail: "Couldn't save. Try again.", need_sql: "Run supabase/patch_foto_header.sql first.", hint_av: "Drag and zoom so your face fits the circle.", hint_cv: "Drag and zoom to choose the visible part."
  }
};
function t(lang, key) { var L = T[lang === "en" ? "en" : "id"]; return L[key] || T.id[key] || key; }

root.IB_ProfilMediaCore = { SPEC: SPEC, MAX_IN: MAX_IN, MAX_OUT: MAX_OUT, QUALITY: QUALITY, mode: mode, checkFile: checkFile, fit: fit, centered: centered, zoomTo: zoomTo, pathFor: pathFor, urlOk: urlOk, t: t, T: T };
})(typeof window !== "undefined" ? window : globalThis);
