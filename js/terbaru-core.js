/* Fungsi murni untuk kartu "Yang Baru Di Daerah Kamu" di beranda: kapan kartu muncul, dan memilih isi kartunya.
   Semua isi dipilih dari data event asli yang sudah dimuat (tidak ada contoh / karangan). Kota hanya dari pilihan pengguna
   (gwm_loc / gwm_tcity), tidak pernah dari GPS. Diuji di tests/terbaru-core.test.mjs. */
(function(root, factory){
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.IB_TerbaruCore = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function(){
  var MIN_GAP_H = 24;      /* kartu muncul bila terakhir dibuka lebih dari ini (jam) */
  var WINDOW_DAYS = 30;    /* acuan "baru" paling jauh sekian hari ke belakang */
  var END_DAYS = 7;        /* event multi-hari yang sedang berjalan: "segera berakhir" bila tutup dalam sekian hari */
  var SOON_DAYS = 3;       /* event yang belum mulai / satu hari: ditandai bila hari-H dalam sekian hari (jangan sampai ketinggalan) */
  var CAP = { fresh: 4, hot: 3, city: 3, ending: 3, tpl: 2 };

  function num(v){ v = +v; return isFinite(v) && v > 0 ? v : 0; }
  function norm(x){ return String(x == null ? "" : x).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function endOf(e){ return (e && (e.end_date || e.event_date)) || ""; }
  function ymd(s){ return /^\d{4}-\d{2}-\d{2}/.test(String(s || "")) ? String(s).slice(0, 10) : ""; }
  function dayDiff(a, b){ return Math.round((Date.parse(ymd(b) + "T00:00:00Z") - Date.parse(ymd(a) + "T00:00:00Z")) / 864e5); }
  function active(e, today){ var en = ymd(endOf(e)); return !!en && en >= today; }

  /* Kota pilihan pengguna: gwm_loc (JSON {city}) lebih dulu, lalu gwm_tcity. "semua" / "*" / kosong = tidak memilih kota.
     Kota tebakan otomatis dari IP (gwm_loc.auto, js/ipgeo.js) BUKAN pilihan pengguna, jadi diabaikan kecuali allowAuto = true. */
  function cityOf(locRaw, tcity, allowAuto){
    var c = "";
    try { var o = JSON.parse(locRaw || "null"); if (o && typeof o.city === "string" && (allowAuto || !o.auto)) c = o.city; } catch (e) {}
    if (!c || norm(c) === "semua" || norm(c) === "all") c = (tcity && tcity !== "*") ? String(tcity) : "";
    return (norm(c) === "semua" || norm(c) === "all") ? "" : c.trim();
  }

  /* Acuan waktu: kunjungan terakhir, paling jauh WINDOW_DAYS ke belakang. Null = pengunjung pertama / data rusak. */
  function baseline(last, now){
    var l = num(last);
    if (!l || l > now) return null;
    return Math.max(l, now - WINDOW_DAYS * 864e5);
  }

  /* Perlu menampilkan kartu? force = ?terbaru=1 (uji / panggil manual). */
  function shouldShow(last, now, force, minH){
    if (force) return true;
    var l = num(last);
    if (!l || l > now) return false;
    return now - l >= (minH || MIN_GAP_H) * 36e5;
  }

  function sameCity(e, city){ return !!city && norm(e && e.city) === norm(city); }
  function byDate(a, b){ return ymd(a.event_date) < ymd(b.event_date) ? -1 : ymd(a.event_date) > ymd(b.event_date) ? 1 : 0; }

  /* Event baru diunggah setelah acuan. Pilih kota pengguna bila ada; tanpa kota = seluruh Indonesia. Terbaru dulu. */
  function pickFresh(events, since, today, city, cap){
    if (!since) return [];
    return (events || []).filter(function(e){
      var t = Date.parse(e && e.created_at);
      return isFinite(t) && t > since && active(e, today) && (!city || sameCity(e, city));
    }).sort(function(a, b){ return Date.parse(b.created_at) - Date.parse(a.created_at); }).slice(0, cap || CAP.fresh);
  }

  /* Paling ramai: rows = [{event_id, views}] dari server. Hanya event aktif yang ada di data. Di kota pengguna bila ada,
     kalau tidak ada yang cocok dipakai seluruh Indonesia (scope "all"). */
  function pickHot(events, rows, today, city, cap){
    var by = {}; (events || []).forEach(function(e){ if (e && e.id != null && active(e, today)) by[e.id] = e; });
    var list = (rows || []).map(function(r){ var e = by[r && r.event_id]; return e && num(r.views) ? { e: e, views: num(r.views) } : null; })
      .filter(Boolean).sort(function(a, b){ return b.views - a.views; });
    var inCity = city ? list.filter(function(x){ return sameCity(x.e, city); }) : [];
    var scope = inCity.length ? "city" : "all";
    return { scope: scope, items: (inCity.length ? inCity : list).slice(0, cap || CAP.hot) };
  }

  /* Event di kota pengguna yang paling dekat jadwalnya. */
  function pickCity(events, today, city, cap){
    if (!city) return [];
    return (events || []).filter(function(e){ return active(e, today) && sameCity(e, city); }).sort(byDate).slice(0, cap || CAP.city);
  }

  /* Sisa hari sampai event berakhir (0 = hari ini). */
  function daysLeft(e, today){ return dayDiff(today, endOf(e)); }

  /* Segera berakhir: multi-hari yang sedang berjalan tutup <= END_DAYS hari, atau hari-H <= SOON_DAYS hari. Kota pengguna didahulukan, lalu yang paling cepat berakhir. */
  function pickEnding(events, today, city, cap){
    return (events || []).filter(function(e){
      if (!active(e, today)) return false;
      var d = daysLeft(e, today), running = ymd(e.event_date) <= today && ymd(endOf(e)) > ymd(e.event_date);
      return d >= 0 && d <= (running ? END_DAYS : SOON_DAYS);
    }).sort(function(a, b){
      var ca = sameCity(a, city) ? 0 : 1, cb = sameCity(b, city) ? 0 : 1;
      return ca - cb || daysLeft(a, today) - daysLeft(b, today) || byDate(a, b);
    }).slice(0, cap || CAP.ending);
  }

  /* Template baru (baris tpl_products yang aktif, dibuat setelah acuan). */
  function pickTemplates(rows, since, cap){
    if (!since) return [];
    return (rows || []).filter(function(r){ var t = Date.parse(r && r.created_at); return r && r.is_active !== false && isFinite(t) && t > since; })
      .sort(function(a, b){ return Date.parse(b.created_at) - Date.parse(a.created_at); }).slice(0, cap || CAP.tpl);
  }

  /* Susun seluruh isi. Satu event hanya muncul sekali (urutan: baru, ramai, di kota, segera berakhir). */
  function compose(o){
    var today = o.today, city = o.city || "", used = {};
    function fresh(list){ return list.filter(function(e){ if (used[e.id]) return false; used[e.id] = 1; return true; }); }
    var fr = pickFresh(o.events, o.since, today, city, CAP.fresh); fr.forEach(function(e){ used[e.id] = 1; });
    var hot = pickHot(o.events, o.rows, today, city, CAP.hot + 6);
    var hotItems = hot.items.filter(function(x){ if (used[x.e.id]) return false; return true; }).slice(0, CAP.hot); hotItems.forEach(function(x){ used[x.e.id] = 1; });
    var ct = fresh(pickCity(o.events, today, city, CAP.city + 6)).slice(0, CAP.city);
    var en = fresh(pickEnding(o.events, today, city, CAP.ending + 6)).slice(0, CAP.ending);
    return { fresh: fr, tpl: pickTemplates(o.tpl, o.since, CAP.tpl), hot: { scope: hot.scope, items: hotItems }, city: ct, ending: en, cityName: city };
  }

  /* Tautan "Lihat Event": halaman statis per event (/e/<slug>), cadangan: aplikasi. Tidak membuat alamat dari nol tanpa slug/id. */
  function eventHref(e){
    if (!e) return "event";
    if (e.slug) return "e/" + encodeURIComponent(e.slug);
    return (e.category === "naikgunung" ? "gunung" : "event") + "?e=" + encodeURIComponent(e.id);
  }

  /* Kunci label sisa waktu: today | tomorrow | days (dengan n). */
  function leftKey(d){ return d <= 0 ? { k: "today" } : d === 1 ? { k: "tomorrow" } : { k: "days", n: d }; }

  return { MIN_GAP_H: MIN_GAP_H, WINDOW_DAYS: WINDOW_DAYS, END_DAYS: END_DAYS, SOON_DAYS: SOON_DAYS, CAP: CAP, cityOf: cityOf, baseline: baseline, shouldShow: shouldShow,
    pickFresh: pickFresh, pickHot: pickHot, pickCity: pickCity, pickEnding: pickEnding, pickTemplates: pickTemplates, compose: compose,
    daysLeft: daysLeft, eventHref: eventHref, leftKey: leftKey, active: active, endOf: endOf, norm: norm };
});
