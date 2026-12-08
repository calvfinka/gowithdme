/* Pesan: menjaga lembar percakapan pas dengan area yang BENAR-BENAR terlihat (css/pesan-fit.css memakai --mvh dan --mvt).
   - visualViewport.height/offsetTop berubah saat keyboard muncul dan saat bilah alamat Chrome menyusut/membesar.
   - Saat tinggi berubah dan pembaca sedang di dasar percakapan, pesan terbaru tetap terlihat (tidak tertutup keyboard).
   - Catatan aturan (satu baris) bisa diketuk untuk dibuka. */
(function () {
  "use strict";
  var W = window, D = document, R = D.documentElement, vv = W.visualViewport, raf = 0, last = "";

  function apply() {
    raf = 0;
    var h = Math.round(vv ? vv.height : W.innerHeight), t = Math.round(vv ? vv.offsetTop : 0), k = h + "/" + t;
    if (k === last) return;
    var grew = last && h < +last.split("/")[0];
    last = k;
    R.style.setProperty("--mvh", h + "px");
    R.style.setProperty("--mvt", t + "px");
    if (grew) stick();
  }
  function stick() { // keyboard naik: bila tadi di dasar percakapan, tetap di dasar
    var L = D.getElementById("mList");
    if (!L) return;
    if (L.scrollHeight - L.scrollTop - L.clientHeight < 160 + 80) L.scrollTop = L.scrollHeight;
  }
  function soon() { if (!raf) raf = W.requestAnimationFrame ? W.requestAnimationFrame(apply) : setTimeout(apply, 16); }

  apply();
  if (vv) { vv.addEventListener("resize", soon); vv.addEventListener("scroll", soon); }
  W.addEventListener("resize", soon);
  W.addEventListener("orientationchange", soon);
  // fokus ke kotak ketik: Chrome kadang menggulir halaman; kembalikan ke posisi 0 supaya lembar tidak bergeser
  D.addEventListener("focusin", function (e) {
    if (e.target && e.target.id === "mTxt") { setTimeout(function () { try { W.scrollTo(0, 0); } catch (x) {} soon(); stick(); }, 120); }
  });
  D.addEventListener("click", function (e) {
    var n = e.target.closest && e.target.closest(".ms-note,.gwm-bot-tip");
    if (n && n.closest(".mp-main") && !e.target.closest("a,button")) n.classList.toggle("open");
  });
})();
