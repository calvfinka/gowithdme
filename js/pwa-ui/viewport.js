/* Penjaga tampilan aplikasi (PWA): posisi tetap walau "Situs desktop" aktif di Chrome HP, dan tidak menciut karena ada elemen yang melebar.
   Bagian murni (zoomFor) tanpa DOM supaya bisa diuji. Bagian DOM hanya jalan di aplikasi terpasang (html.gwm-app). */
(function(root){
"use strict";
/* Mode "Situs desktop" membuat lebar layout ~980px di layar HP ~400px. Hasilnya skala tampilan salah dan bilah tetap bergeser.
   Mengembalikan faktor zoom CSS yang mengembalikan lebar layout ke lebar layar, atau 1 bila tidak perlu. */
function zoomFor(innerW,screenW){
  innerW=+innerW;screenW=+screenW;
  if(!(innerW>0)||!(screenW>0))return 1;
  if(screenW>600)return 1;                 /* tablet / HP landscape: biarkan */
  var r=innerW/screenW;
  if(r<1.25)return 1;                      /* toleransi pembulatan dan scrollbar */
  return Math.min(Math.round(r*1000)/1000,3);
}
root.IB_PwaView={zoomFor:zoomFor};
if(typeof document==="undefined")return;
var d=document.documentElement;
if(!d.classList.contains("gwm-app"))return;

function setMeta(w){
  var m=document.querySelector('meta[name="viewport"]');
  if(!m){m=document.createElement("meta");m.name="viewport";document.head.appendChild(m)}
  m.content="width="+w+", initial-scale=1, minimum-scale=1, viewport-fit=cover";
}
function apply(){
  try{
    var sw=screen.width||0,iw=window.innerWidth||0;
    var z=zoomFor(iw,sw);
    if(z>1){
      d.style.setProperty("--pw-z",String(z));
      d.classList.add("gwm-zoomed");
    }else{
      d.classList.remove("gwm-zoomed");
      d.style.removeProperty("--pw-z");
    }
  }catch(e){}
}
/* langkah 1: minta lebar sama dengan layar (sebagian versi Chrome menurutinya walau mode desktop) */
try{if(screen.width&&screen.width<=600)setMeta(screen.width)}catch(e){}
/* langkah 2: bila lebar layout masih terlalu besar, koreksi dengan zoom CSS */
apply();
var t=0;
function later(){clearTimeout(t);t=setTimeout(apply,120)}
addEventListener("resize",later);
addEventListener("orientationchange",later);
addEventListener("load",function(){setTimeout(apply,200)});
})(typeof window!=="undefined"?window:globalThis);
