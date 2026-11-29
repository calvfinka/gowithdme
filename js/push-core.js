/* Fungsi murni untuk notifikasi konser di kota pengguna (Web Push). Tidak menyentuh jaringan atau DOM, jadi bisa diuji.
   Isi: daftar kota dalam radius (dari IB_GEO), deteksi dukungan peramban (termasuk aturan iPhone), konversi kunci VAPID,
   dan perapian pilihan pengguna. Koordinat tidak dikirim ke server: hanya nama kota dalam jangkauan.
   Diuji di tests/push-core.test.mjs. */
(function(root, factory){
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.IB_PushCore = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function(){
  var RADII = [0, 10, 25, 50];            /* km; 0 = hanya kotanya sendiri */
  var DEFAULT_RADIUS = 25;
  var CATS = ["konser", "festival"];      /* kategori yang bisa dipilih */
  var DEFAULT_CATS = ["konser"];
  var MAX_CITIES = 40;                    /* batas daftar kota yang dikirim (cegah muatan besar) */

  function key(s){ return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function num(v){ return typeof v === "number" && isFinite(v); }

  function km(aLat, aLng, bLat, bLng){
    var R = 6371, rad = Math.PI / 180;
    var dLat = (bLat - aLat) * rad, dLng = (bLng - aLng) * rad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function canonCity(name, geo){
    var k = key(name), names = Object.keys(geo || {});
    for (var i = 0; i < names.length; i++) if (key(names[i]) === k) return names[i];
    return "";
  }

  function radius(r){
    r = parseInt(r, 10);
    return RADII.indexOf(r) >= 0 ? r : DEFAULT_RADIUS;
  }

  function categories(list){
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function(c){
      c = String(c || "").toLowerCase();
      if (CATS.indexOf(c) >= 0 && out.indexOf(c) < 0) out.push(c);
    });
    return out.length ? out : DEFAULT_CATS.slice();
  }

  /* Kota yang masuk jangkauan: kota pilihan + semua kota di IB_GEO dalam radius km. Kota pilihan selalu di urutan pertama,
     sisanya dari yang terdekat. Kota tak dikenal -> []. */
  function nearby(city, radiusKm, geo){
    var c = canonCity(city, geo);
    if (!c) return [];
    var r = radius(radiusKm), out = [c];
    if (r > 0) {
      var o = geo[c], list = [];
      Object.keys(geo).forEach(function(n){
        if (n === c) return;
        var g = geo[n];
        if (!g || !num(g[0]) || !num(g[1])) return;
        var d = km(o[0], o[1], g[0], g[1]);
        if (d <= r) list.push({ n: n, d: d });
      });
      list.sort(function(a, b){ return a.d - b.d; });
      list.forEach(function(x){ out.push(x.n); });
    }
    return out.slice(0, MAX_CITIES);
  }

  function isIOS(env){
    var ua = String(env.ua || "");
    return /iphone|ipad|ipod/i.test(ua) || (env.platform === "MacIntel" && (env.maxTouchPoints || 0) > 1);
  }

  /* env: {secure, hasSW, hasPush, hasNotif, ua, platform, maxTouchPoints, standalone, permission}
     Hasil: {ok:true} atau {ok:false, reason}. reason: insecure | ios_install | unsupported | denied. */
  function support(env){
    env = env || {};
    if (!env.secure) return { ok: false, reason: "insecure" };
    if (!env.hasSW || !env.hasPush || !env.hasNotif) {
      /* iPhone/iPad: Web Push hanya ada di aplikasi web yang ditambahkan ke Layar Utama (iOS 16.4+) */
      if (isIOS(env) && !env.standalone) return { ok: false, reason: "ios_install" };
      return { ok: false, reason: "unsupported" };
    }
    if (env.permission === "denied") return { ok: false, reason: "denied" };
    return { ok: true };
  }

  /* Kunci VAPID publik (base64url) -> Uint8Array untuk pushManager.subscribe. Kunci rusak -> null. */
  function keyBytes(b64){
    var s = String(b64 || "").trim();
    if (!/^[A-Za-z0-9_-]{80,100}$/.test(s)) return null;
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var raw;
    try { raw = typeof atob === "function" ? atob(s) : Buffer.from(s, "base64").toString("binary"); } catch (e) { return null; }
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out.length === 65 && out[0] === 4 ? out : null;   /* titik P-256 tak terkompresi */
  }

  /* PushSubscription.toJSON() -> {endpoint, p256dh, auth} atau null bila tidak lengkap / bukan https. */
  function subRow(json){
    var j = json || {}, k = j.keys || {};
    if (typeof j.endpoint !== "string" || !/^https:\/\//.test(j.endpoint) || j.endpoint.length > 1000) return null;
    if (!k.p256dh || !k.auth) return null;
    return { endpoint: j.endpoint, p256dh: String(k.p256dh), auth: String(k.auth) };
  }

  /* Pilihan pengguna -> argumen push_save. Null bila kota tidak dikenal. */
  function payload(sub, opt, geo, lang){
    var row = subRow(sub);
    var city = canonCity(opt && opt.city, geo);
    if (!row || !city) return null;
    var r = radius(opt.radius);
    return {
      p_endpoint: row.endpoint, p_p256dh: row.p256dh, p_auth: row.auth,
      p_city: city, p_radius: r, p_cities: nearby(city, r, geo),
      p_categories: categories(opt.categories), p_lang: lang === "en" ? "en" : "id"
    };
  }

  return {
    RADII: RADII, DEFAULT_RADIUS: DEFAULT_RADIUS, CATS: CATS, DEFAULT_CATS: DEFAULT_CATS,
    km: km, canonCity: canonCity, radius: radius, categories: categories, nearby: nearby,
    support: support, keyBytes: keyBytes, subRow: subRow, payload: payload
  };
});
