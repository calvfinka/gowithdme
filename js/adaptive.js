/* GoWithDME — tampilan hemat (satu mode untuk semua perangkat).
   Mode adaptif (Otomatis / Seimbang / Penuh, deteksi RAM-CPU-GPU, ukur frame-rate) sudah dihapus.
   Semua perangkat kini selalu memakai tingkat HEMAT: tanpa animasi, blur kaca, atau bayangan berat.
   1) Memasang <html data-tier="low" data-dev="phone|tablet|desktop" data-motion="full|reduce"> sedini mungkin.
   2) Perilaku UI: menu aktif, tombol ke atas, bayangan bilah atas, lewati ke konten, warna bilah browser.
   Dimuat di <head> (sinkron) supaya atribut terpasang sebelum halaman digambar, jadi tidak berkedip. */
(function(){
  var d=document,r=d.documentElement,tier="low";
  try{localStorage.removeItem("gwm-quality");sessionStorage.removeItem("gwm-qprobe")}catch(e){}
  function mq(q){try{return !!(window.matchMedia&&matchMedia(q).matches)}catch(e){return false}}
  function dev(){var w=window.innerWidth||screen.width||1024;return w<=640?"phone":(w<=900?"tablet":"desktop")}
  var reduce=mq("(prefers-reduced-motion: reduce)");
  function paint(){r.setAttribute("data-tier",tier);r.setAttribute("data-dev",dev());r.setAttribute("data-motion",reduce?"reduce":"full");window.GWM_Z=1}
  paint();
  /* GWM_PERF dipertahankan (hanya baca) agar skrip lain tidak error; mode selalu "low". */
  window.GWM_PERF={get tier(){return tier},get mode(){return tier},get dev(){return dev()},set:function(){}};
  var resizeT;window.addEventListener("resize",function(){clearTimeout(resizeT);resizeT=setTimeout(paint,150)},{passive:true});

  d.addEventListener("DOMContentLoaded",function(){
    var top=d.querySelector(".topbar"),T=top?top.dataset:{};
    var seg=(location.pathname.replace(/\/+$/,"").split("/").pop()||"").replace(/\.html$/,"");
    var key=seg===""||seg==="index"||seg==="id"||seg==="en"?"home":seg;
    // menu aktif
    [].forEach.call(d.querySelectorAll(".pnav a[data-k]"),function(a){if(a.getAttribute("data-k")===key)a.setAttribute("aria-current","page")});
    // menu: "Pilih kota" memakai tombol kota di bilah atas (yang disembunyikan di HP)
    var ml=d.getElementById("mmLoc");
    if(ml)ml.addEventListener("click",function(){var mm=d.getElementById("mm"),x=mm&&!mm.hidden&&mm.querySelector("[data-mmx]");if(x)x.click();var t=d.getElementById("tbLocBtn");if(t)setTimeout(function(){t.click()},60)});
    // lewati ke konten
    var main=d.querySelector("main.main")||d.querySelector(".page")||d.querySelector("main");
    if(main){if(!main.id)main.id="main";main.setAttribute("tabindex","-1");
      var sk=d.createElement("a");sk.className="skip";sk.href="#"+main.id;sk.textContent=T.skip||"Skip to content";d.body.insertBefore(sk,d.body.firstChild)}
    // tombol ke atas (tanpa animasi gulir)
    var up=d.createElement("button");up.type="button";up.className="totop";up.setAttribute("aria-label",T.top||"Back to top");
    up.innerHTML='<svg class="i" aria-hidden="true"><use href="#i-up"/></svg>';
    up.onclick=function(){window.scrollTo({top:0,behavior:"auto"})};d.body.appendChild(up);
    var tick=false;
    function onScroll(){if(tick)return;tick=true;requestAnimationFrame(function(){tick=false;var y=window.pageYOffset||0;
      if(top)top.classList.toggle("scrolled",y>6);up.classList.toggle("on",y>700)})}
    window.addEventListener("scroll",onScroll,{passive:true});onScroll();
    // warna bilah browser mengikuti tema
    var meta=d.querySelector('meta[name="theme-color"]');
    function theme(){if(!meta)return;var c=getComputedStyle(r).getPropertyValue(r.classList.contains("gwm-app")?"--pw-bg":"--bg").trim();if(c)meta.setAttribute("content",c)}
    theme();try{new MutationObserver(theme).observe(r,{attributes:true,attributeFilter:["data-theme"]})}catch(e){}
  });
})();

/* Keterangan ikon (tooltip). Ikon tanpa teks menampilkan namanya (diambil dari aria-label / data-tip):
   - PC: arahkan kursor sebentar, atau fokus lewat keyboard (Tab).
   - Ponsel/tablet: TAHAN ikon sekitar setengah detik. Tahan tidak menjalankan tombolnya; ketuk biasa tetap berfungsi.
   Lencana angka (mis. pesan baru) ikut disebut. Warna mengikuti tema lewat variabel --bg/--ink. */
(function(){
  var d=document,tip=null,timer=0,hideT=0,cur=null,suppress=0,lpTarget=null,sx=0,sy=0;
  var css='.gwm-tip{position:fixed;z-index:2147483000;left:0;top:0;max-width:min(260px,calc(100vw - 20px));padding:6px 10px;border-radius:8px;'+
    'background:var(--ink,#1D1D1F);color:var(--bg,#fff);font:600 12.5px/1.35 var(--f,system-ui,sans-serif);letter-spacing:0;pointer-events:none;'+
    'box-shadow:0 6px 18px rgba(0,0,0,.22);opacity:0;transform:translateY(3px);transition:opacity .12s,transform .12s;text-align:center;white-space:normal}'+
    '.gwm-tip.on{opacity:1;transform:none}'+
    '@media (prefers-reduced-motion:reduce){.gwm-tip{transition:none}}'+
    '[data-gwm-tip]{-webkit-touch-callout:none}';
  function inject(){if(d.getElementById("gwm-tip-css"))return;var s=d.createElement("style");s.id="gwm-tip-css";s.textContent=css;(d.head||d.documentElement).appendChild(s)}
  /* teks yang benar-benar tampil (elemen yang disembunyikan CSS, mis. label "Masuk" di layar sempit, tidak dihitung) */
  function plain(el){
    var t="",w=d.createTreeWalker(el,NodeFilter.SHOW_TEXT,null),n;
    while((n=w.nextNode())){var p=n.parentElement;if(!p||p.closest("svg,.nb,[hidden]"))continue;if(!(p.getClientRects&&p.getClientRects().length))continue;t+=n.nodeValue}
    return t.replace(/\s+/g," ").trim()}
  function badge(el){var b=el.querySelector(".nb");if(!b||b.hidden)return "";var t=(b.textContent||"").trim();return t&&t!=="0"?t:""}
  /* ikon-saja: punya nama (aria-label / data-tip) tetapi tidak punya teks yang terlihat */
  function find(n){
    var el=n&&n.closest?n.closest("[data-tip],button[aria-label],a[aria-label],[role=button][aria-label]"):null;
    if(!el||el.disabled||el.closest("[hidden]"))return null;
    if(el.hasAttribute("data-tip"))return el;
    if(plain(el))return null;
    return el;
  }
  /* nama event untuk tombol simpan / bagikan / cari teman di kartu dan baris daftar */
  function evName(el){
    if(!(el.hasAttribute("data-sv")||el.hasAttribute("data-sh")||el.hasAttribute("data-bd")))return "";
    var c=el.closest(".tile,.r");if(!c)return "";
    var n=c.matches(".tile")?c.getAttribute("aria-label"):((c.querySelector(".rt b")||{}).textContent);
    return (n||"").trim();
  }
  function label(el){
    /* tombol berstatus (mis. Simpan): pakai teks khusus saat aktif */
    var on=el.getAttribute("aria-pressed")==="true"&&el.getAttribute("data-tip-on");
    var t=on||el.getAttribute("data-tip")||el.getAttribute("aria-label")||"";
    var n=badge(el);if(n)t+=" ("+n+")";
    var e=evName(el);if(e)t+=" \u2014 "+(e.length>60?e.slice(0,57)+"\u2026":e);
    return t.trim();
  }
  function ensure(){if(tip)return tip;inject();tip=d.createElement("div");tip.className="gwm-tip";tip.setAttribute("role","tooltip");tip.setAttribute("aria-hidden","true");d.body.appendChild(tip);return tip}
  function show(el){
    var t=label(el);if(!t)return;
    var b=ensure();b.textContent=t;b.style.left="0px";b.style.top="0px";b.classList.remove("on");
    var r=el.getBoundingClientRect(),w=b.offsetWidth,h=b.offsetHeight,vw=window.innerWidth,vh=window.innerHeight;
    var x=Math.round(r.left+r.width/2-w/2);x=Math.max(8,Math.min(vw-w-8,x));
    /* di atas ikon; bila tidak muat (mis. bilah atas), di bawahnya. Pada layar sentuh jari menutupi bawah, jadi utamakan atas. */
    var y=r.top-h-8;if(y<8)y=r.bottom+8;if(y+h>vh-8)y=Math.max(8,vh-h-8);
    b.style.left=x+"px";b.style.top=y+"px";
    cur=el;requestAnimationFrame(function(){b&&b.classList.add("on")});
  }
  function hide(){clearTimeout(timer);clearTimeout(hideT);if(tip)tip.classList.remove("on");cur=null}
  function mark(el){if(el&&!el.hasAttribute("data-gwm-tip"))el.setAttribute("data-gwm-tip","")}
  /* PC: kursor */
  d.addEventListener("pointerover",function(e){
    if(e.pointerType!=="mouse")return;var el=find(e.target);if(!el||el===cur)return;
    clearTimeout(timer);timer=setTimeout(function(){show(el)},420);
  });
  d.addEventListener("pointerout",function(e){if(e.pointerType!=="mouse")return;var el=find(e.target);if(el&&!el.contains(e.relatedTarget))hide()});
  d.addEventListener("pointerdown",function(e){if(e.pointerType==="mouse")hide()});
  /* keyboard */
  d.addEventListener("focusin",function(e){var el=find(e.target);if(!el)return;try{if(!el.matches(":focus-visible"))return}catch(x){return}show(el)});
  d.addEventListener("focusout",hide);
  d.addEventListener("keydown",function(e){if(e.key==="Escape")hide()});
  /* ponsel/tablet: tahan */
  d.addEventListener("pointerdown",function(e){
    if(e.pointerType==="mouse")return;var el=find(e.target);if(!el)return;
    mark(el);lpTarget=el;sx=e.clientX;sy=e.clientY;clearTimeout(timer);
    timer=setTimeout(function(){show(el);suppress=Date.now()+900;clearTimeout(hideT);hideT=setTimeout(hide,1800)},480);
  });
  function cancelLP(){clearTimeout(timer);lpTarget=null}
  d.addEventListener("pointermove",function(e){if(e.pointerType==="mouse"||!lpTarget)return;if(Math.abs(e.clientX-sx)>10||Math.abs(e.clientY-sy)>10)cancelLP()},{passive:true});
  d.addEventListener("pointerup",function(e){if(e.pointerType!=="mouse"){cancelLP();if(cur)clearTimeout(hideT),hideT=setTimeout(hide,1200)}});
  d.addEventListener("pointercancel",function(){cancelLP();hide()});
  d.addEventListener("scroll",hide,{passive:true,capture:true});
  /* setelah tahan, lepas jari jangan ikut menekan tombolnya */
  d.addEventListener("click",function(e){if(Date.now()<suppress&&find(e.target)){e.preventDefault();e.stopPropagation();suppress=0}},true);
  d.addEventListener("contextmenu",function(e){if((lpTarget||Date.now()<suppress)&&find(e.target))e.preventDefault()});
})();
