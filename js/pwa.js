/* Pendaftaran service worker (offline + cepat), tombol "Pasang aplikasi", dan penanda offline. */
(function () {
  "use strict";
  var L = document.documentElement.lang === "en" ? "en" : "id";
  var T = {
    id: { off: "Kamu sedang offline. Menampilkan data tersimpan.", on: "Kembali online.", ios: "Di iPhone/iPad: ketuk tombol Bagikan, lalu pilih Tambah ke Layar Utama.", wait: "Memasang aplikasi… tunggu sebentar, ikonnya akan muncul di layar utama.", done: "Aplikasi terpasang. Buka dari layar utama." },
    en: { off: "You're offline. Showing saved data.", on: "Back online.", ios: "On iPhone/iPad: tap the Share button, then choose Add to Home Screen.", wait: "Installing… the icon will appear on your home screen shortly.", done: "App installed. Open it from your home screen." }
  }[L];

  var h = location.hostname;
  if ("serviceWorker" in navigator && (location.protocol === "https:" || h === "localhost" || h === "127.0.0.1")) {
    var s = document.currentScript || document.querySelector('script[src*="pwa.js"]');
    var url, key = "";
    try { url = new URL("../sw.js", s && s.src ? s.src : document.baseURI).href; key = (s && s.src) || ""; } catch (e) { url = "/sw.js"; }
    /* Daftar SEGERA (tidak menunggu semua gambar selesai dimuat): Chrome baru menawarkan "Pasang aplikasi" setelah service worker aktif. */
    var reg = function () {
      navigator.serviceWorker.register(url).then(function () { return navigator.serviceWorker.ready; }).then(function (r) {
        /* cangkang offline diunduh di belakang layar, sekali per versi, saat browser menganggur (tidak berebut dengan halaman) */
        var seen = ""; try { seen = localStorage.getItem("gwm_warm") || ""; } catch (e) {}
        if (!key || seen === key || !r.active) return;
        var go = function () { try { r.active.postMessage({ type: "gwm-warm" }); localStorage.setItem("gwm_warm", key); } catch (e) {} };
        if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 6000 }); else setTimeout(go, 3000);
      }).catch(function () {});
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", reg); else reg();
  }

  var dp = null;
  function btn() { return document.getElementById("mmInstall"); }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); dp = e;
    var b = btn(); if (b) b.hidden = false;
  });
  window.addEventListener("appinstalled", function () { dp = null; var b = btn(); if (b) b.hidden = true; show(T.done, 4000); });
  /* iOS tidak punya beforeinstallprompt: tombol Pasang tetap tampil (kecuali sudah terpasang) dan menampilkan petunjuk manual */
  var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var inApp = navigator.standalone === true || !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  function showIos() { var b = btn(); if (b && ios && !inApp) b.hidden = false; }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showIos); else showIos();
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#mmInstall");
    if (!b) return;
    if (!dp) { if (ios) show(T.ios, 7000); return; }
    var ev = dp; dp = null; b.disabled = true;
    ev.prompt();
    ev.userChoice.then(function (c) {
      b.disabled = false;
      if (c && c.outcome === "accepted") { b.hidden = true; show(T.wait, 9000); } /* Chrome menyusun paket aplikasi di server Google: beri tahu supaya tidak dikira macet */
    }, function () { b.disabled = false; });
  });

  var pill = null;
  /* di aplikasi terpasang ada navigasi bawah (--pw-bot): pil harus duduk di atasnya, bukan menimpanya */
  var PILL_BOTTOM = document.documentElement.classList.contains("gwm-app") ? "calc(var(--pw-bot,68px) + 12px)" : "max(16px,env(safe-area-inset-bottom))";
  function show(t, auto) {
    if (!pill) {
      pill = document.createElement("div");
      pill.setAttribute("role", "status");
      pill.style.cssText = "position:fixed;left:50%;bottom:" + PILL_BOTTOM + ";transform:translateX(-50%);z-index:9999;background:#16251f;color:#fff;padding:9px 16px;border-radius:999px;font:600 13px/1.3 system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3);max-width:calc(100vw - 32px);text-align:center";
      document.body.appendChild(pill);
    }
    pill.textContent = t; pill.hidden = false;
    clearTimeout(pill._t);
    if (auto) pill._t = setTimeout(function () { pill.hidden = true; }, auto === true ? 2500 : auto);
  }
  window.addEventListener("offline", function () { show(T.off, false); });
  window.addEventListener("online", function () { if (pill && !pill.hidden) show(T.on, true); });
  if (navigator.onLine === false && document.body) show(T.off, false);
})();
