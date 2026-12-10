/* GWM service worker: bisa dibuka offline dan lebih cepat saat kunjungan ulang.
   Template ini diubah menjadi /sw.js oleh tools/build.py (VER = versi build, cache lama dibuang otomatis).
   Aturan:
   - Halaman (navigasi): jaringan dulu; bila gagal/lambat dan ada salinan, pakai salinan; bila tak ada, halaman offline.
   - CSS/JS/gambar/font satu domain: tampilkan salinan dulu, perbarui di belakang layar (stale-while-revalidate).
   - File .json (data event, indeks blog): jaringan dulu, salinan bila offline.
   - Pustaka Supabase (versi dikunci di CDN): salinan dulu.
   - Font Google: salinan dulu (tanpa ini teks offline jatuh ke font sistem).
   - Selain itu (Supabase API, cuaca, login, admin, POST) TIDAK disentuh.
   Siap-offline sejak kunjungan pertama: setelah aktif, "cangkang aplikasi" (halaman utama + CSS/JS-nya + data event) diunduh di belakang layar (pesan gwm-warm), BUKAN saat install, supaya PWA cepat siap dipasang.
   Daftarnya dibuat tools/build.py (PRE di bawah), disimpan di CORE (tidak ikut dipangkas), dan dipakai sebagai salinan cadangan navigasi.
   Notifikasi (Web Push): event "push" menampilkan ringkasan konser baru dari supabase/functions/push-digest; mengetuknya membuka halaman tujuan.
   pushsubscriptionchange: peramban mengganti langganan -> buat ulang di sini, lalu minta halaman yang terbuka menyimpannya (js/push-sync.js; service worker tak punya sesi login). */
"use strict";
var VER = "202612100441";
var CORE = "gwm-core-" + VER, PAGES = "gwm-pages-" + VER, STATIC = "gwm-static-" + VER, DATA = "gwm-data-" + VER, CDN = "gwm-cdn-v1";
var KEEP = [CORE, PAGES, STATIC, DATA, CDN];
var LIMIT = {}; LIMIT[PAGES] = 40; LIMIT[STATIC] = 160; LIMIT[DATA] = 16;
var SCOPE = self.registration.scope;
var OFFLINE_KEY = SCOPE + "__offline";
var OFFLINE_SRC = ["offline", "offline.html"];
var PRE = {"pages":["","id/","id/event","id/gunung","id/bantuan","en/","en/event","en/gunung","en/bantuan"],"assets":["css/style.css?v=202612100441","css/adaptive.css?v=202612100441","css/naver.css?v=202612100441","css/dsk.css?v=202612100441","css/balance.css?v=202612100441","css/dsk-b.css?v=202612100441","css/polish.css?v=202612100441","css/portal-pro.css?v=202612100441","css/glass.css?v=202612100441","css/gwicons.css?v=202612100441","css/pwa-ui.css?v=202612100441","css/simple.css?v=202612100441","css/fit.css?v=202612100441","js/pwa-ui/detect.js?v=202612100441","js/pwa-ui/viewport.js?v=202612100441","js/theme.js?v=202612100441","js/pwa.js?v=202612100441","js/adaptive.js?v=202612100441","css/ads.css?v=202612100441","css/teman.css?v=202612100441","css/terbaru.css?v=202612100441","js/i18n.js?v=202612100441","js/config.js?v=202612100441","js/word-filter.js?v=202612100441","js/next-core.js?v=202612100441","js/lineup-core.js?v=202612100441","js/events-src.js?v=202612100441","js/supa.js?v=202612100441","js/probation-core.js?v=202612100441","js/regions.js?v=202612100441","js/geo-core.js?v=202612100441","js/ads-core.js?v=202612100441","js/ads.js?v=202612100441","js/share.js?v=202612100441","js/safety-core.js?v=202612100441","js/ajakan.js?v=202612100441","js/empty-core.js?v=202612100441","js/since-core.js?v=202612100441","js/city-core.js?v=202612100441","js/teman.js?v=202612100441","js/forum-event.js?v=202612100441","js/now.js?v=202612100441","js/gwm-bot.js?v=202612100441","js/home.js?v=202612100441","js/terbaru-core.js?v=202612100441","js/terbaru.js?v=202612100441","js/app.js?v=202612100441","js/ipgeo-core.js?v=202612100441","js/ipgeo.js?v=202612100441","js/pwa-ui/core.js?v=202612100441","js/pwa-ui/home.js?v=202612100441","js/portal-core.js?v=202612100441","js/monetize-core.js?v=202612100441","js/blogtab-core.js?v=202612100441","js/gunung-data.js?v=202612100441","js/search-index.js?v=202612100441","js/search.js?v=202612100441","js/navauth.js?v=202612100441","js/naver.js?v=202612100441","js/portal-pro.js?v=202612100441","js/track.js?v=202612100441","js/push-core.js?v=202612100441","js/push-native.js?v=202612100441","js/push-sync.js?v=202612100441","js/saved-sync-core.js?v=202612100441","js/saved-sync.js?v=202612100441","js/pwa-ui/shell.js?v=202612100441","css/panel.css?v=202612100441","js/bantuan.js?v=202612100441","assets/favicon.svg"],"data":["data/events.json"]}; /*PRE*/
var LIB = /^https:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/@supabase\/supabase-js@\d+\.\d+\.\d+\//;
var SKIP = /\/(?:admin|login)(?:\.html)?\/?$/;
var ASSET = /\.(?:css|js|png|jpe?g|webp|avif|gif|svg|ico|woff2?)$/i;

function clean(res) { // respons hasil redirect tidak boleh dipakai untuk navigasi: salin jadi respons biasa
  if (!res || !res.redirected) return Promise.resolve(res);
  return res.blob().then(function (b) { return new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers }); });
}
function trim(c, max) {
  if (!max) return Promise.resolve();
  return c.keys().then(function (k) { return k.length > max ? Promise.all(k.slice(0, k.length - max).map(function (x) { return c.delete(x); })) : 0; });
}
function put(name, req, res) {
  return caches.open(name).then(function (c) {
    return clean(res).then(function (r) { return c.put(req, r); }).then(function () { return trim(c, LIMIT[name]); });
  }).catch(function () {});
}
function wait(ms) { return new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, ms); }); }
function storable(res, any) { return res && (res.ok || res.type === "opaque") && (any || res.type === "basic"); }

function lookup(req, names, ignoreSearch) { // cari salinan di beberapa cache, berurutan
  var i = 0;
  function next() {
    if (i >= names.length) return Promise.resolve(undefined);
    return caches.open(names[i++]).then(function (c) { return c.match(req, { ignoreSearch: !!ignoreSearch }); }).then(function (r) { return r || next(); });
  }
  return next();
}
function networkFirst(ev, name, ms, ignoreSearch, any, alt) {
  var req = ev.request;
  return caches.open(name).then(function (c) {
    return lookup(req, [name].concat(alt || []), ignoreSearch).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (storable(res, any)) ev.waitUntil(put(name, req, res.clone()));
        return res.status >= 500 && hit ? hit : res;
      });
      if (!hit) return net;                 // kunjungan pertama: tunggu jaringan, tanpa batas waktu
      net.catch(function () {});
      return Promise.race([net, wait(ms)]).catch(function () { return hit; });
    });
  });
}
function swr(ev, name) {
  var req = ev.request;
  return caches.open(name).then(function (c) {
    return c.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (storable(res, true)) ev.waitUntil(put(name, req, res.clone()));
        return res;
      });
      if (hit) { ev.waitUntil(net.catch(function () {})); return hit; }
      return net;
    });
  });
}
function cacheFirst(ev, name) {
  var req = ev.request;
  return caches.open(name).then(function (c) {
    return c.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (storable(res, true)) ev.waitUntil(put(name, req, res.clone()));
        return res;
      });
    });
  });
}
function navigate(ev) {
  return networkFirst(ev, PAGES, 4000, true, false, [CORE]).catch(function () {
    return caches.match(OFFLINE_KEY).then(function (o) { return o || Response.error(); });
  });
}

function precache() { // halaman offline; tidak boleh menggagalkan pemasangan
  return caches.open(CORE).then(function (c) {
    var i = 0;
    function next() {
      if (i >= OFFLINE_SRC.length) return;
      var u = new URL(OFFLINE_SRC[i++], SCOPE).href;
      return fetch(u, { cache: "reload" }).then(function (res) {
        if (!res.ok) return next();
        return res.clone().text().then(function (t) {
          if (t.indexOf("data-gwm-offline") < 0) return next(); // bukan halaman offline kita (mis. 404/SPA fallback)
          return clean(res).then(function (r) { return c.put(OFFLINE_KEY, r); });
        });
      }).catch(next);
    }
    return next();
  }).catch(function () {});
}

function warm(url, name, isPage) { // satu berkas cangkang: gagal = dilewati, tidak menggagalkan pemasangan
  var u = new URL(url, SCOPE).href;
  return fetch(u, isPage ? { cache: "reload" } : undefined).then(function (res) {
    if (!res.ok || res.type !== "basic") return;
    if (isPage && !/html/i.test(res.headers.get("content-type") || "")) return;
    return caches.open(name).then(function (c) { return clean(res).then(function (r) { return c.put(u, r); }); });
  }).catch(function () {});
}
function shell() { // unduh bertahap (4 sekaligus) agar tidak berebut dengan halaman yang sedang dibuka
  var jobs = [];
  PRE.pages.forEach(function (u) { jobs.push([u, CORE, true]); });
  PRE.assets.forEach(function (u) { jobs.push([u, STATIC, false]); });
  PRE.data.forEach(function (u) { jobs.push([u, DATA, false]); });
  var i = 0;
  function worker() {
    if (i >= jobs.length) return Promise.resolve();
    var j = jobs[i++];
    return warm(j[0], j[1], j[2]).then(worker);
  }
  var w = [], n = Math.min(4, jobs.length);
  while (n--) w.push(worker());
  return Promise.all(w);
}

/* Pemasangan SENGAJA ringan (hanya halaman offline): Chrome baru menganggap PWA "siap dipasang" setelah service worker aktif,
   jadi mengunduh puluhan berkas di sini membuat tombol Pasang muncul lama. Cangkang diunduh di belakang layar setelah
   halaman meminta (pesan gwm-warm dari js/pwa.js saat browser menganggur). */
self.addEventListener("install", function (ev) {
  ev.waitUntil(precache().then(function () { return self.skipWaiting(); }));
});
var warming = null;
self.addEventListener("message", function (ev) {
  var d = ev.data || {};
  if (d.type === "gwm-warm") { if (!warming) warming = shell().catch(function () {}).then(function () { warming = null; }); ev.waitUntil(warming); }
  else if (d.type === "gwm-ep" && typeof d.endpoint === "string" && /^https:\/\//.test(d.endpoint)) ev.waitUntil(rememberEp(d.endpoint));
});
self.addEventListener("activate", function (ev) {
  ev.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("gwm-") === 0 && KEEP.indexOf(k) < 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (ev) {
  var req = ev.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    if (LIB.test(req.url) || url.hostname === "fonts.gstatic.com") ev.respondWith(cacheFirst(ev, CDN));
    else if (url.hostname === "fonts.googleapis.com") ev.respondWith(swr(ev, CDN));
    return;
  }
  if (url.pathname === new URL("sw.js", SCOPE).pathname) return;
  if (req.mode === "navigate") { if (!SKIP.test(url.pathname)) ev.respondWith(navigate(ev)); return; }
  if (/\.json$/i.test(url.pathname)) {
    ev.respondWith(networkFirst(ev, DATA, 4000, false, false).catch(function () {
      return caches.match(req).then(function (r) { return r || Response.error(); });
    }));
    return;
  }
  if (ASSET.test(url.pathname)) ev.respondWith(swr(ev, STATIC));
});

/* ---- Notifikasi konser (Web Push) ---- */
function safeTarget(u) { // hanya alamat satu domain; selain itu jatuh ke beranda
  try { var t = new URL(u || "./", SCOPE); return t.origin === self.location.origin ? t.href : SCOPE; } catch (e) { return SCOPE; }
}
function safeImg(u) { // poster hanya dari https
  try { return new URL(u).protocol === "https:"; } catch (e) { return false; }
}
function pageRings() { // adakah halaman terlihat yang siap membunyikan notifikasinya sendiri?
  return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    var asks = list.filter(function (c) { return c.visibilityState === "visible"; }).map(function (c) {
      return new Promise(function (res) {
        var ch = new MessageChannel(), t = setTimeout(function () { done(false); }, 800);
        function done(v) { clearTimeout(t); ch.port1.close(); res(v); }
        ch.port1.onmessage = function (e) { done(e.data === true); };
        c.postMessage({ type: "gwm-chat-ping" }, [ch.port2]);
      });
    });
    return Promise.all(asks).then(function (a) { return a.indexOf(true) >= 0; });
  }).catch(function () { return false; });
}
self.addEventListener("push", function (ev) {
  var d = {};
  try { d = ev.data ? ev.data.json() : {}; } catch (e) { d = {}; }
  if (!d || typeof d !== "object") d = {};
  // peramban mewajibkan setiap push menampilkan notifikasi, jadi isi cadangan tetap ditampilkan bila muatan kosong/rusak
  var opts = {
    body: typeof d.body === "string" ? d.body.slice(0, 240) : "",
    icon: new URL("assets/icon-192.png", SCOPE).href,
    badge: new URL("assets/badge-96.png", SCOPE).href,
    image: (typeof d.image === "string" && safeImg(d.image)) ? d.image : undefined,
    tag: typeof d.tag === "string" ? d.tag.slice(0, 60) : "gwm-digest",
    data: { url: safeTarget(d.url) }
  };
  var title = typeof d.title === "string" && d.title ? d.title.slice(0, 100) : "GoWithDME";
  if (d.type !== "chat") { opts.vibrate = [200, 100, 200]; opts.timestamp = Date.now(); opts.renotify = true; ev.waitUntil(self.registration.showNotification(title, opts)); return; } /* getar = Android boleh memunculkannya sebagai pop-up melayang, bukan hanya di bayangan notifikasi */
  // Pesan baru: bunyi + getar bawaan HP. Bila halaman yang terlihat sudah membunyikan sendiri, notifikasinya senyap (tidak dobel).
  // Tampilan kaya (opsional, bila server mengirim name/text/icon/thread): foto pengirim, isi pesan, tombol Balas + Lihat,
  // dan pesan dari orang yang sama digabung jadi SATU notifikasi (tag per percakapan). Tanpa kolom itu, tampilan lama tetap dipakai.
  var en = d.lang === "en" || (!d.lang && /^en/i.test((self.navigator && self.navigator.language) || ""));
  var name = typeof d.name === "string" ? d.name.replace(/\s+/g, " ").trim().slice(0, 60) : "";
  var text = typeof d.text === "string" ? d.text.replace(/\s+/g, " ").trim().slice(0, 140) : "";
  var thread = typeof d.thread === "string" && /^[\w-]{1,64}$/.test(d.thread) ? d.thread : (typeof d.tid === "string" && /^[\w-]{1,64}$/.test(d.tid) ? d.tid : "");
  var main = safeTarget(d.url);
  var reply = main + (main.indexOf("?") < 0 ? "?" : "&") + "balas=1";
  if (name) title = (en ? "New message from " : "Pesan baru dari ") + name;
  if (text) opts.body = text;
  if (typeof d.icon === "string" && safeImg(d.icon)) opts.icon = d.icon;
  if (thread) opts.tag = "gwm-chat-" + thread;
  opts.actions = [{ action: "reply", title: en ? "Reply" : "Balas" }, { action: "open", title: en ? "View" : "Lihat" }];
  opts.data = { url: main, reply: d.reply ? safeTarget(d.reply) : reply, lines: text ? [text] : [], count: text ? 1 : 0 };
  opts.renotify = false; opts.vibrate = [220, 90, 220]; opts.silent = false; opts.timestamp = Date.now(); /* bunyi + getar = Android boleh memunculkannya sebagai pop-up melayang */
  try { if (self.navigator.setAppBadge && d.badge > 0) self.navigator.setAppBadge(d.badge).catch(function () {}); } catch (e) {}
  /* Setiap pesan = notifikasi BARU (tag unik), bukan pembaruan notifikasi lama. Dengan tag yang sama Android menganggapnya "update"
     dan sering tidak berbunyi/pop-up lagi selama notifikasi lama belum dibuka. Notifikasi lama dari percakapan yang sama ditutup
     setelah yang baru tampil, jadi tetap satu notifikasi per orang. */
  var mid = typeof d.mid === "string" && /^[\w-]{1,64}$/.test(d.mid) ? d.mid : String(Date.now());
  if (thread) { opts.tag = "gwm-chat-" + thread + "-" + mid; opts.data.tid = thread; }
  var prev = (thread && self.registration.getNotifications)
    ? Promise.resolve(self.registration.getNotifications()).then(function (l) {
        return (l || []).filter(function (n) { return n && ((n.data && n.data.tid === thread) || (n.tag && n.tag.indexOf("gwm-chat-" + thread) === 0)); });
      }).catch(function () { return []; })
    : Promise.resolve([]);
  ev.waitUntil(Promise.all([pageRings(), prev]).then(function (r) {
    var olds = r[1] || [], old = olds[olds.length - 1] && olds[olds.length - 1].data;
    if (text && old && old.lines && old.lines.length) { // gabung: pesan sebelumnya ikut tampil, judul memuat jumlahnya
      opts.data.lines = old.lines.concat(text).slice(-5);
      opts.data.count = (old.count || old.lines.length) + 1;
      opts.body = opts.data.lines.join("\n");
      title = title + " (" + opts.data.count + ")";
    }
    if (r[0]) { opts.silent = true; delete opts.vibrate; opts.renotify = false; } /* halaman terbuka sudah berbunyi sendiri */
    return self.registration.showNotification(title, opts).then(function () {
      olds.forEach(function (n) { try { if (n.close) n.close(); } catch (e) {} });
    });
  }));
});
/* ---- Langganan tetap hidup walau aplikasi DITUTUP ----
   Peramban/FCM kadang memutar alamat langganan. Service worker tak punya sesi login, jadi alamat baru dikirim ke Edge Function
   chat-push-rotate dengan bukti alamat LAMA (rahasia perangkat ini). Alamat terakhir diingat di cache (pesan gwm-ep dari chat-live.js). */
var ROTATE = "https://jhqkylnqvhrljpaknjcg.supabase.co/functions/v1/chat-push-rotate";
var VAPID = "BK1qjnpi9oj0cjeRgS1uBCduniyd_sHQVzzOHrCs4eg0OsfV6xg7LDmL5YDUN4qAl5KAsou19kYZzxjJXJEqzB8";
var EP_KEY = SCOPE + "__ep";
function rememberEp(ep) {
  return caches.open(CORE).then(function (c) { return c.put(EP_KEY, new Response(ep, { headers: { "content-type": "text/plain" } })); }).catch(function () {});
}
function lastEp() {
  return caches.open(CORE).then(function (c) { return c.match(EP_KEY); }).then(function (r) { return r ? r.text() : ""; }).catch(function () { return ""; });
}
function vapidKey() {
  var p = VAPID.replace(/-/g, "+").replace(/_/g, "/"); while (p.length % 4) p += "=";
  var b = atob(p), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u;
}
function rotate(oldEp, sub) {
  var j = null; try { j = sub && sub.toJSON ? sub.toJSON() : null; } catch (e) {}
  var ep = (j && j.endpoint) || (sub && sub.endpoint) || "";
  if (!ep || !oldEp || oldEp === ep) return Promise.resolve();
  if (!j || !j.keys || !j.keys.p256dh || !j.keys.auth) return Promise.resolve();
  return fetch(ROTATE, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ old: oldEp, endpoint: ep, p256dh: j.keys.p256dh, auth: j.keys.auth }) })
    .then(function (r) { return r && (r.ok || r.status === 404) ? rememberEp(ep) : null; }).catch(function () {});
}
function heal(oldSub, newSub) { // buat ulang bila perlu, sambungkan ke server, beri tahu halaman terbuka
  var old = oldSub && oldSub.options && oldSub.options.applicationServerKey;
  var fresh = newSub ? Promise.resolve(newSub)
    : self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: old || vapidKey() }).catch(function () { return null; });
  return Promise.all([fresh, lastEp()]).then(function (r) {
    return rotate((oldSub && oldSub.endpoint) || r[1], r[0]);
  }).then(function () { return self.clients.matchAll({ type: "window", includeUncontrolled: true }); })
    .then(function (list) { list.forEach(function (c) { try { c.postMessage({ type: "gwm-push-changed" }); } catch (e) {} }); })
    .catch(function () {});
}
self.addEventListener("pushsubscriptionchange", function (ev) { ev.waitUntil(heal(ev.oldSubscription, ev.newSubscription)); });
self.addEventListener("periodicsync", function (ev) { // pemeriksaan berkala (Chrome, aplikasi terpasang): langganan hilang/berganti -> pulihkan
  if (ev.tag !== "gwm-push-check") return;
  ev.waitUntil(self.registration.pushManager.getSubscription().then(function (sub) {
    if (!sub) return (self.Notification && self.Notification.permission === "denied") ? null : heal(null, null);
    return lastEp().then(function (ep) { return ep && ep !== sub.endpoint ? rotate(ep, sub) : rememberEp(sub.endpoint); });
  }).catch(function () {}));
});
self.addEventListener("notificationclick", function (ev) {
  ev.notification.close();
  var nd = ev.notification.data || {}; // tombol "Balas" membuka percakapan yang sama (balas=1); selain itu alamat utama
  var target = safeTarget(ev.action === "reply" && nd.reply ? nd.reply : nd.url);
  function open() { return self.clients.openWindow(target); }
  ev.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.url && new URL(c.url).origin === self.location.origin && c.navigate && c.focus) {
        // arahkan tab yang ada lalu fokus; gagal di mana pun -> buka jendela baru (jangan sampai ketukan tidak berbuat apa-apa)
        return c.navigate(target).then(function (w) { return (w || c).focus(); }).catch(open);
      }
    }
    return open();
  }).catch(open));
});
