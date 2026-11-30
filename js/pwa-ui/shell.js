/* Kerangka aplikasi: header ringkas + navigasi bawah. Dipakai di semua halaman saat html.gwm-app. */
(function(){
if(!document.documentElement.classList.contains("gwm-app"))return;
var d=document,en=d.documentElement.lang==="en";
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
  '<div class="pw-top-r"><button type="button" class="pw-ib" id="pwBell" aria-label="'+T.notif+'">'+svg("bell")+'<b class="pw-dot" hidden></b></button>'+
  '<a class="pw-av" id="pwAv" href="'+prof+'" aria-label="'+T.profile+'">'+svg("profile")+'</a></div>';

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

function badge(el,n){if(!el||!n)return;var b=d.createElement("b");b.className="pw-count";b.textContent=n>99?"99+":n;el.appendChild(b)}
if(window.sb&&window.getMe&&signed){
  window.getMe().then(function(me){if(!me)return;
    var p=me.profile||{},av=d.getElementById("pwAv");
    if(p.avatar_url){av.textContent="";var im=d.createElement("img");im.src=p.avatar_url;im.alt="";av.appendChild(im)}
    else if(p.nickname)av.textContent=p.nickname.charAt(0).toUpperCase();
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
