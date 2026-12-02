/* Navigasi aplikasi untuk halaman statis (detail event, kota, bulan, Jelajah) saat dibuka dari aplikasi terpasang.
   Halaman-halaman ini sengaja ringan (tanpa CSS/JS situs), jadi di aplikasi mereka tampak "polos" dan tanpa navigasi bawah.
   Skrip ini mandiri: aktif HANYA di aplikasi terpasang (standalone); di browser biasa tidak mengubah apa pun. */
(function(){
"use strict";
var d=document,de=d.documentElement;
var app=!!(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
if(!app||de.classList.contains("gwm-app")||!d.body)return;
var en=de.lang==="en",L=en?"en":"id";
var S=d.currentScript&&d.currentScript.src||"";
function url(p){try{return new URL("../"+L+"/"+p,S).href}catch(e){return p}}
var tc=d.querySelector('meta[name="theme-color"]');
if(!tc){tc=d.createElement("meta");tc.name="theme-color";d.head.appendChild(tc)}
tc.setAttribute("content","#f6f7f6");
var T=en?{home:"Home",explore:"Explore",create:"Create Plan",chat:"Chat",profile:"Profile",nav:"Main navigation"}
        :{home:"Home",explore:"Jelajah",create:"Buat Plan",chat:"Chat",profile:"Profil",nav:"Navigasi utama"};
var P={home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  explore:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',plus:'<path d="M12 5v14M5 12h14"/>',
  chat:'<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.2A8.4 8.4 0 1 1 21 11.5z"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'};
function svg(n){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+P[n]+'</svg>'}
var signed=false;
try{for(var i=0;i<localStorage.length;i++)if(/^sb-.+-auth-token$/.test(localStorage.key(i)))signed=true}catch(e){}
var st=d.createElement("style");
st.textContent='html.gwm-static{--pw-bot:calc(68px + env(safe-area-inset-bottom,0px))}'
+'html.gwm-static body{padding-bottom:var(--pw-bot)}'
+'.pws-nav{position:fixed;left:50%;transform:translateX(-50%);bottom:0;width:100%;max-width:430px;height:var(--pw-bot);padding-bottom:env(safe-area-inset-bottom,0px);box-sizing:border-box;z-index:40;display:grid;grid-template-columns:repeat(5,1fr);background:#FAFAF7;border-top:1px solid #e3e5e2;font:600 11px/1.2 Inter,system-ui,sans-serif}'
+'.pws-nav a{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:#5b6b64;text-decoration:none;border:0}'
+'.pws-nav a[aria-current="page"]{color:#0E5A46}'
+'.pws-nav svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}'
+'.pws-nav .pws-fab{justify-content:flex-end;padding-bottom:9px;color:#E4501A}'
+'.pws-nav .pws-fab i{position:absolute;top:-22px;width:58px;height:58px;border-radius:50%;background:#E4501A;color:#fff;display:grid;place-items:center;border:4px solid #FAFAF7;box-shadow:0 8px 20px rgba(228,80,26,.38)}'
+'.pws-nav .pws-fab svg{width:28px;height:28px;stroke-width:2.6}';
d.head.appendChild(st);
de.classList.add("gwm-static");
function item(href,icon,label,on){return '<a href="'+href+'"'+(on?' aria-current="page"':'')+'>'+svg(icon)+'<span>'+label+'</span></a>'}
var n=d.createElement("nav");n.className="pws-nav";n.setAttribute("aria-label",T.nav);
n.innerHTML=item(url(""),"home",T.home,false)+item(url("event"),"explore",T.explore,true)
 +'<a class="pws-fab" href="'+url("teman?new=1")+'"><i>'+svg("plus")+'</i><span>'+T.create+'</span></a>'
 +item(url("pesan"),"chat",T.chat,false)+item(url(signed?"profil":"login"),"profile",T.profile,false);
d.body.appendChild(n);
})();
