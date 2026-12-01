/* Ganti foto profil dan header di halaman profil sendiri. Hanya jalan di aplikasi terpasang (html.gwm-app); di browser hanya menampilkan petunjuk.
   Alur: ketuk tombol kamera -> menu (pilih / hapus) -> pemotong (geser + zoom) -> unggah webp <= 1 MB -> set_my_avatar / set_my_cover. */
(function(){
"use strict";
var C=window.IB_ProfilMediaCore;if(!C||!window.sb)return;
var D=document,H=D.documentElement,LANG=(H.lang||"id").slice(0,2)==="en"?"en":"id";
function t(k){return C.t(LANG,k)}
function toast(m){var el=D.getElementById("toast");if(!el){alert(m);return}el.textContent=m;el.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){el.classList.remove("on")},Math.max(2800,m.length*55))}
function isApp(){return H.classList.contains("gwm-app")}

var cur=null;   /* {kind,img,z,x,y,busy} */
var file=D.createElement("input");file.type="file";file.accept="image/*";file.hidden=true;D.body.appendChild(file);
var menu=null,dlg=null,cv=null;

function el(tag,cls,html){var e=D.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

/* ---- menu pilihan ---- */
function openMenu(kind,hasImg){
  closeMenu();
  menu=el("dialog","pfm-dlg");
  menu.innerHTML='<h3>'+esc(t(kind==="avatar"?"t_av":"t_cv"))+'</h3>'
   +'<div class="pfm-acts"><button class="btn pri" type="button" data-a="pick">'+esc(t("pick"))+'</button>'
   +(hasImg?'<button class="btn line" type="button" data-a="del">'+esc(t("remove"))+'</button>':'')
   +'<button class="btn ghost" type="button" data-a="x">'+esc(t("cancel"))+'</button></div>';
  menu.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-a]");if(!a)return;
    var act=a.dataset.a;closeMenu();
    if(act==="pick"){file.value="";file.dataset.kind=kind;file.click()}
    else if(act==="del")remove(kind)});
  menu.addEventListener("close",function(){if(menu){menu.remove();menu=null}});
  D.body.appendChild(menu);menu.showModal();
}
function closeMenu(){if(menu){try{menu.close()}catch(e){}if(menu){menu.remove();menu=null}}}

/* ---- pemotong ---- */
function dims(){var S=C.SPEC[cur.kind];return{W:S.w,H:S.h}}
function paint(){var d=dims(),f=C.fit(cur.img.naturalWidth,cur.img.naturalHeight,d.W,d.H,cur.z,cur.x,cur.y);cur.x=f.x;cur.y=f.y;
  var c=cv.getContext("2d");c.fillStyle="#fff";c.fillRect(0,0,d.W,d.H);c.imageSmoothingQuality="high";c.drawImage(cur.img,f.x,f.y,f.w,f.h)}
function setZoom(z){var d=dims(),f=C.zoomTo(cur.img.naturalWidth,cur.img.naturalHeight,d.W,d.H,cur.z,z,cur.x,cur.y);cur.z=f.z;cur.x=f.x;cur.y=f.y;D.getElementById("pfmZoom").value=cur.z;paint()}
function lock(on){cur.busy=on;D.getElementById("pfmSave").disabled=D.getElementById("pfmCancel").disabled=on;D.getElementById("pfmSave").textContent=on?t("saving"):t("save")}

function openCrop(kind,img){
  var S=C.SPEC[kind],c0=C.centered(img.naturalWidth,img.naturalHeight,S.w,S.h);
  cur={kind:kind,img:img,z:1,x:c0.x,y:c0.y,busy:false};
  if(dlg){dlg.remove();dlg=null}
  dlg=el("dialog","pfm-dlg pfm-crop");
  dlg.innerHTML='<h3>'+esc(t(kind==="avatar"?"t_av":"t_cv"))+'</h3><p class="pfm-hint">'+esc(t(kind==="avatar"?"hint_av":"hint_cv"))+'</p>'
   +'<div class="pfm-stage'+(kind==="avatar"?" round":"")+'" id="pfmStage" tabindex="0" style="aspect-ratio:'+S.w+'/'+S.h+'"><canvas id="pfmCv" width="'+S.w+'" height="'+S.h+'"></canvas></div>'
   +'<label class="pfm-zoom">'+esc(t("zoom"))+'<input id="pfmZoom" type="range" min="1" max="4" step="0.01" value="1"></label>'
   +'<div class="pfm-acts"><button class="btn pri" id="pfmSave" type="button">'+esc(t("save"))+'</button><button class="btn ghost" id="pfmCancel" type="button">'+esc(t("cancel"))+'</button></div>';
  D.body.appendChild(dlg);cv=D.getElementById("pfmCv");
  var st=D.getElementById("pfmStage"),pts={};
  function gap(){var k=Object.keys(pts);return k.length<2?0:Math.hypot(pts[k[0]].x-pts[k[1]].x,pts[k[0]].y-pts[k[1]].y)}
  st.onpointerdown=function(e){pts[e.pointerId]={x:e.clientX,y:e.clientY};try{st.setPointerCapture(e.pointerId)}catch(x){}};
  st.onpointermove=function(e){var p=pts[e.pointerId];if(!p||cur.busy)return;var before=gap(),r=S.w/st.clientWidth,dx=(e.clientX-p.x)*r,dy=(e.clientY-p.y)*r;
    pts[e.pointerId]={x:e.clientX,y:e.clientY};
    if(before){setZoom(cur.z*gap()/before)}else{cur.x+=dx;cur.y+=dy;paint()}};
  st.onpointerup=st.onpointercancel=function(e){delete pts[e.pointerId]};
  st.onkeydown=function(e){var m={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[e.key];if(m){e.preventDefault();cur.x+=m[0];cur.y+=m[1];paint()}};
  D.getElementById("pfmZoom").oninput=function(){setZoom(+this.value)};
  D.getElementById("pfmCancel").onclick=function(){dlg.close()};
  D.getElementById("pfmSave").onclick=save;
  dlg.addEventListener("cancel",function(e){if(cur&&cur.busy)e.preventDefault()});
  dlg.addEventListener("close",function(){if(dlg){dlg.remove();dlg=null}cur=null});
  paint();dlg.showModal();
}

/* ---- unggah ---- */
function encode(){
  return new Promise(function(ok){
    var i=0;(function next(){cv.toBlob(function(b){
      if(!b)return ok(null);
      if(b.size<=C.MAX_OUT||i>=C.QUALITY.length-1)return ok(b);
      i++;next()},"image/webp",C.QUALITY[i])})();
  }).then(function(b){if(b&&b.type==="image/webp"&&b.size<=C.MAX_OUT)return b;
    return new Promise(function(ok){cv.toBlob(function(j){ok(j)},"image/jpeg",.8)})});
}
function uid(){return sb.auth.getSession().then(function(r){var s=r&&r.data&&r.data.session;if(!s)throw new Error("login");return s.user.id})}
function clean(kind,id,keep){var f=sb.storage.from(C.SPEC[kind].bucket);
  return f.list(id).then(function(r){var old=(r.data||[]).map(function(o){return id+"/"+o.name}).filter(function(p){return p!==keep});if(old.length)return f.remove(old)}).catch(function(){})}
function fail(e){var m=(e&&e.message)||"";toast(/set_my_|bucket not found|schema cache|does not exist/i.test(m)?t("need_sql"):t("fail"))}
function done(kind,url,msg){var d={};d[C.SPEC[kind].field]=url;window.dispatchEvent(new CustomEvent("pf-media",{detail:d}));toast(t(msg))}

function save(){
  if(!cur||cur.busy)return;var kind=cur.kind,S=C.SPEC[kind];lock(true);
  Promise.all([encode(),uid()]).then(function(r){var b=r[0],id=r[1];if(!b||b.size>C.MAX_OUT)throw new Error("size");
    var path=C.pathFor(kind,id,Date.now(),b.type==="image/webp"?"webp":"jpg");
    return sb.storage.from(S.bucket).upload(path,b,{contentType:b.type,upsert:false,cacheControl:"31536000"}).then(function(u){if(u.error)throw u.error;
      var url=sb.storage.from(S.bucket).getPublicUrl(path).data.publicUrl;
      if(!C.urlOk(kind,id,url))throw new Error("url");
      return sb.rpc(S.rpc,{p_url:url}).then(function(x){if(x.error)throw x.error;return clean(kind,id,path).then(function(){return url})})})})
  .then(function(url){var d=dlg;lock(false);if(d)d.close();done(kind,url,kind==="avatar"?"ok_av":"ok_cv")})
  .catch(function(e){if(cur)lock(false);fail(e)});
}
function remove(kind){var S=C.SPEC[kind];
  uid().then(function(id){return sb.rpc(S.rpc,{p_url:null}).then(function(x){if(x.error)throw x.error;return clean(kind,id,null)})})
  .then(function(){done(kind,null,kind==="avatar"?"gone_av":"gone_cv")}).catch(fail)}

/* ---- pilih berkas ---- */
file.addEventListener("change",function(){var f=file.files[0],kind=file.dataset.kind;file.value="";if(!f||!kind)return;
  var bad=C.checkFile(f.type,f.size);if(bad)return toast(t(bad==="big"?"big":"bad_type"));
  var u=URL.createObjectURL(f),i=new Image();
  i.onload=function(){URL.revokeObjectURL(u);if(!(i.naturalWidth>0&&i.naturalHeight>0))return toast(t("read_err"));openCrop(kind,i)};
  i.onerror=function(){URL.revokeObjectURL(u);toast(t("read_err"))};i.src=u});

/* ---- tombol di profil (delegasi; profil.js menggambar ulang halaman) ---- */
D.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-media]");if(!b)return;
  e.preventDefault();var kind=b.dataset.media;if(!C.SPEC[kind])return;
  if(C.mode({mine:true,isApp:isApp()})!=="edit")return toast(t("app_only"));
  openMenu(kind,b.dataset.has==="1")});
})();
