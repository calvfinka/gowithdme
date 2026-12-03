/* Kerangka aplikasi: header ringkas + navigasi bawah. Dipakai di semua halaman saat html.gwm-app. */
(function(){
if(!document.documentElement.classList.contains("gwm-app"))return;
var d=document,en=d.documentElement.lang==="en",SELF=d.currentScript&&d.currentScript.src||"";
var T=en?{home:"Home",explore:"Explore",create:"Create Plan",chat:"Chat",profile:"Profile",notif:"My plans and requests",nav:"Main navigation"}
        :{home:"Home",explore:"Jelajah",create:"Buat Plan",chat:"Chat",profile:"Profil",notif:"Plan saya dan permintaan",nav:"Navigasi utama"};
var P={home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  explore:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',plus:'<path d="M12 5v14M5 12h14"/>',
  chat:'<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.2A8.4 8.4 0 1 1 21 11.5z"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',bell:'<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 21h4"/>'};
function svg(n){return'<svg viewBox="0 0 24 24" aria-hidden="true">'+P[n]+'</svg>'}
var page=(location.pathname.split("/").pop()||"index").replace(/\.html$/,"")||"index";
var signed=false;
try{for(var i=0;i<localStorage.length;i++)if(/^sb-.+-auth-token$/.test(localStorage.key(i)))signed=true}catch(e){}
var prof=signed?"profil":"login";

var h=d.createElement("header");h.className="pw-top";
h.innerHTML='<a class="pw-logo" href="./"><svg viewBox="0 0 32 32" aria-hidden="true"><rect class="mk-bg" width="32" height="32" rx="7.5"/><path class="mk-g" d="M23.35 11.75A8.5 8.5 0 1 0 24.5 16"/><path class="mk-b" d="M16.5 16H24.5"/></svg><span>GoWith<b>DME</b></span></a>'+
  '<div class="pw-top-r"><button type="button" class="pw-ib" id="pwBell" aria-label="'+T.notif+'" data-tip="'+(en?"Plans you joined and join requests (red dot = new)":"Plan yang kamu ikuti dan permintaan gabung (titik merah = baru)")+'">'+svg("bell")+'<b class="pw-dot" hidden></b></button>'+'</div>';

function item(href,icon,label,on,extra){return'<a href="'+href+'"'+(on?' aria-current="page"':'')+(extra||"")+'>'+svg(icon)+'<span>'+label+'</span></a>'}
var n=d.createElement("nav");n.className="pw-nav";n.setAttribute("aria-label",T.nav);
n.innerHTML=item("./","home",T.home,page==="index"||page===d.documentElement.lang)+
  item("event","explore",T.explore,page==="event"||page==="gunung")+
  '<a class="pw-fab" id="pwCreate" href="teman?new=1"><i>'+svg("plus")+'</i><span>'+T.create+'</span></a>'+
  item("pesan","chat",T.chat,page==="pesan",' id="pwChat"')+
  item(prof,"profile",T.profile,page==="profil"||page==="login");
d.body.insertBefore(h,d.body.firstChild);d.body.appendChild(n);

/* kotak cari di bilah atas versi situs disembunyikan, jadi halaman Jelajah punya kotak cari sendiri */
var main=d.querySelector("main");
if((page==="event"||page==="gunung")&&main){var f=d.createElement("form");f.className="pw-search pw-pgsearch";f.setAttribute("role","search");f.action=page;f.method="get";
  var inp=d.createElement("input");inp.type="search";inp.name="q";inp.placeholder=en?"Search events or cities...":"Cari event atau kota...";inp.setAttribute("aria-label",inp.placeholder);
  inp.value=new URLSearchParams(location.search).get("q")||"";f.appendChild(inp);main.insertBefore(f,main.firstChild)}
d.getElementById("pwBell").onclick=function(){
  if(!signed){location.href="login";return}
  if(window.IB_Ajakan)window.IB_Ajakan.mine();else location.href="./?mine=1"};

/* header jadi kaca buram setelah halaman digulir */
var sc=false;function onScroll(){if(sc)return;sc=true;requestAnimationFrame(function(){sc=false;h.classList.toggle("scrolled",(window.pageYOffset||0)>6)})}
addEventListener("scroll",onScroll,{passive:true});onScroll();

/* Profil = pusat akun: menu berkelompok. Tampil hanya di profil sendiri. */
var pfBox=d.getElementById("pfBox");
if(page==="profil"&&pfBox&&!new URLSearchParams(location.search).get("u")){
  var M=en?{act:"My activity",cre:"For creators",set:"Settings",menu:"Account menu",saved:"Saved",ticket:"Ticket transfer",submit:"Submit event",promo:"Advertise",theme:"Theme",dark:"Dark",light:"Light",
      lang:"Language",langN:"Bahasa Indonesia",help:"Help",about:"About",out:"Log out",outQ:"Log out?",outT:"You can log back in anytime.",cancel:"Cancel",build:"Build"}
    :{act:"Aktivitas saya",cre:"Untuk kreator",set:"Pengaturan",menu:"Menu akun",saved:"Tersimpan",ticket:"Pindah Tiket",submit:"Ajukan Event",promo:"Pasang Iklan",theme:"Tema",dark:"Gelap",light:"Terang",
      lang:"Bahasa",langN:"English",help:"Bantuan",about:"About",out:"Keluar",outQ:"Keluar dari akun?",outT:"Kamu bisa masuk lagi kapan saja.",cancel:"Batal",build:"Build"};
  var I={saved:'<path d="M6 3h12v18l-6-4-6 4z"/>',ticket:'<path d="M3 8a2 2 0 0 0 0 8v2a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-2a2 2 0 0 1 0-8V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z"/><path d="M14 6v12"/>',
    submit:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M12 13v5M9.5 15.5h5"/>',promo:'<path d="M3 10v4h4l8 5V5L7 10z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
    theme:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',lang:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',about:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    out:'<path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H9"/>'};
  var ver=(/[?&]v=(\d+)/.exec(SELF)||[])[1]||"",chev='<svg class="pw-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  function row(href,k,label,extra,attr){return'<a href="'+href+'"'+(attr||"")+'><i>'+svg2(k)+'</i><span>'+label+'</span>'+(extra||"")+chev+'</a>'}
  function svg2(k){return'<svg viewBox="0 0 24 24" aria-hidden="true">'+I[k]+'</svg>'}
  function themeNow(){return d.documentElement.getAttribute("data-theme")==="dark"?M.dark:M.light}
  var other="../"+(en?"id":"en")+"/";
  var menu=d.createElement("nav");menu.className="pw-menu";menu.setAttribute("aria-label",M.menu);
  menu.innerHTML='<h2>'+M.act+'</h2><div class="pw-list">'+row("event?kat=tersimpan","saved",M.saved)+row("tiket","ticket",M.ticket)+'</div>'+
    '<h2>'+M.cre+'</h2><div class="pw-list">'+row("ajukan","submit",M.submit)+row("./#promo","promo",M.promo)+'</div>'+
    '<h2>'+M.set+'</h2><div class="pw-list"><button type="button" id="pwTheme"><i>'+svg2("theme")+'</i><span>'+M.theme+'</span><small id="pwThemeV">'+themeNow()+'</small></button>'+
    row(other,"lang",M.lang,'<small>'+M.langN+'</small>')+row("bantuan","help",M.help)+row("about","about",M.about,ver?'<small>'+M.build+' '+ver+'</small>':"")+'</div>'+
    (signed?'<div class="pw-list pw-out"><button type="button" id="pwOut" class="out"><i>'+svg2("out")+'</i><span>'+M.out+'</span></button></div>':"");
  pfBox.insertAdjacentElement("afterend",menu);
  menu.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;
    if(b.id==="pwTheme"){var r=d.documentElement,t=r.getAttribute("data-theme")==="dark"?"light":"dark";r.setAttribute("data-theme",t);
      try{localStorage.setItem("gwm-theme",t)}catch(x){}d.getElementById("pwThemeV").textContent=themeNow();return}
    if(b.id==="pwOut"){var dg=d.createElement("dialog");dg.className="pw-sheet";
      dg.innerHTML='<h3>'+M.outQ+'</h3><p class="pw-sheet-p">'+M.outT+'</p><button type="button" class="pw-btn danger">'+M.out+'</button><button type="button" class="pw-btn ghost">'+M.cancel+'</button>';
      d.body.appendChild(dg);var bs=dg.querySelectorAll("button");
      bs[1].onclick=function(){dg.close()};
      bs[0].onclick=function(){bs[0].disabled=true;var go=function(){location.href="./"};if(window.sb)sb.auth.signOut().then(go,go);else go()};
      dg.addEventListener("click",function(x){if(x.target===dg)dg.close()});
      dg.addEventListener("close",function(){dg.remove()});dg.showModal()}})}

function badge(el,n){if(!el||!n)return;var b=d.createElement("b");b.className="pw-count";b.textContent=n>99?"99+":n;el.appendChild(b)}
if(window.sb&&window.getMe&&signed){
  window.getMe().then(function(me){if(!me)return;
    var p=me.profile||{},pl=n.querySelector("a:last-child"),sv=pl&&pl.querySelector("svg");
    if(p.avatar_url&&sv){var im=d.createElement("img");im.src=p.avatar_url;im.alt="";im.className="pw-navav";
      im.onerror=function(){im.replaceWith(sv)};sv.replaceWith(im)}
    sb.rpc("chat_unread").then(function(r){badge(d.getElementById("pwChat"),+r.data||0)},function(){});
    sb.from("invitations").select("id").eq("host_id",me.user.id).in("status",["open","full"]).then(function(q){
      var ids=(q.data||[]).map(function(z){return z.id});if(!ids.length)return;
      sb.from("invitation_members").select("invitation_id",{count:"exact",head:true}).in("invitation_id",ids).eq("status","pending")
        .then(function(c){if(c.count)d.querySelector("#pwBell .pw-dot").hidden=false})})
  }).catch(function(){});
}
if(/[?&]mine=1/.test(location.search)&&window.IB_Ajakan)window.IB_Ajakan.mine();
addEventListener("hashchange",function(){if(page==="index"||page===d.documentElement.lang){var pane=/^#(blog|deals|promo)$/.test(location.hash);if(pane!==d.documentElement.classList.contains("gwm-app-pane"))location.reload()}});
})();
