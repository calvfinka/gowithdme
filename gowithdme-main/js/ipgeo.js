/* Kota awal otomatis dari IP: pengunjung baru tidak perlu login atau menyalakan GPS. Aturan keputusan ada di js/ipgeo-core.js (diuji).
   Yang keluar dari perangkat hanya sebuah permintaan GET ke layanan IP-ke-lokasi (alamat IP ikut terlihat oleh layanan itu, seperti
   pada permintaan web mana pun); tidak ada data akun, tidak ada cookie. Hasilnya disimpan di perangkat (gwm_loc, gwm_ipgeo). */
(function(){
  var C = window.IB_IpGeoCore, d = document;
  if (!C) return;
  var tr = window.IB_T || function(k){ return k; };
  var LOC = "gwm_loc", FLAG = "gwm_ipgeo", TRY = "gwm_ipgeo_try";
  var BOT = /bot|crawl|spider|slurp|lighthouse|headless|preview/i;
  /* Urutan cadangan: GeoJS (tanpa kunci, HTTPS, CORS), lalu ipwho.is (batas gratis 1.000 permintaan/hari per domain). */
  var SOURCES = ["https://get.geojs.io/v1/ip/geo.json", "https://ipwho.is/"];

  function ls(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }

  function fetchOne(url){
    var ctl = window.AbortController ? new AbortController() : null, t;
    var p = fetch(url, { credentials: "omit", signal: ctl ? ctl.signal : undefined }).then(function(r){
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    }).then(C.normalize);
    var timeout = new Promise(function(_, rej){ t = setTimeout(function(){ if (ctl) ctl.abort(); rej(new Error("timeout")); }, 4500); });
    return Promise.race([p, timeout]).then(function(v){ clearTimeout(t); return v; }, function(e){ clearTimeout(t); throw e; });
  }

  /* Coba layanan satu per satu sampai ada jawaban yang berguna. Semua gagal -> null (tidak ada yang disimpan, sesi berikutnya mencoba lagi). */
  function lookup(){
    var i = 0;
    function next(){
      if (i >= SOURCES.length) return Promise.resolve(null);
      return fetchOne(SOURCES[i++]).then(function(v){ return v || next(); }, next);
    }
    return next();
  }

  function activeCities(A){
    var seen = {}, out = [];
    A.events().forEach(function(e){ if (e.city && A.isActive(e) && !seen[e.city]) { seen[e.city] = 1; out.push(e.city); } });
    return out;
  }

  function apply(info, mode){
    var A = window.IB_Api;
    if (!A || !A.ready) return;
    var r = C.pick(info, { listed: activeCities(A), geo: window.IB_GEO });
    /* Catat bahwa perangkat ini sudah ditebak (apa pun hasilnya) supaya tidak mengulang tiap kunjungan, termasuk setelah pengunjung menekan "Reset". */
    put(FLAG, JSON.stringify({ t: Date.now(), city: r.city || "", why: r.reason || r.via || "" }));
    if (!r.city) return;
    /* Pengunjung mungkin sudah memilih sesuatu selagi permintaan berjalan: pilihan sendiri menang. */
    var f = A.filters(), saved = ls(LOC);
    if (mode === "first" && (saved || f.city !== "semua" || f.prov || f.macro)) return;
    if (mode === "refresh") {
      var cur; try { cur = JSON.parse(saved); } catch (e) {}
      if (!cur || !cur.auto) return;
      if (cur.city === r.city) { put(LOC, C.stamp(r.city, Date.now())); return; }   /* kota sama: cukup perbarui cap waktu */
    }
    A.setLocation({ city: r.city, prov: "", macro: "", radiusKm: 0 });
    put(LOC, C.stamp(r.city, Date.now()));                                           /* setLocation menyimpan tanpa penanda auto: timpa dengan penanda */
    if (window.toast) window.toast(tr("ipg_toast", { c: r.city }), 7000);
  }

  function start(){
    var mode = C.shouldDetect({
      loc: ls(LOC), flag: ls(FLAG), search: location.search,
      bot: !!navigator.webdriver || BOT.test(navigator.userAgent || "")
    }, Date.now());
    if (!mode || !window.IB_Api || navigator.onLine === false) return;
    /* Satu percobaan per sesi, supaya jaringan yang bermasalah tidak memicu panggilan berulang di tiap halaman. */
    try { if (sessionStorage.getItem(TRY)) return; sessionStorage.setItem(TRY, "1"); } catch (e) {}
    var A = window.IB_Api;
    var ready = A.ready ? Promise.resolve() : new Promise(function(res){ d.addEventListener("ib:ready", function(){ res(); }, { once: true }); });
    Promise.all([lookup(), ready]).then(function(v){ if (v[0]) apply(v[0], mode); }).catch(function(){});
  }

  /* Mulai setelah halaman selesai dimuat agar tidak bersaing dengan unduhan event. */
  if (d.readyState === "complete") start(); else window.addEventListener("load", start);
})();
