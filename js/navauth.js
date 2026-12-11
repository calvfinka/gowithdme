/* Header sadar-login: memperbarui tombol profil & lencana pesan belum dibaca di topbar dan mega menu. */
(function(){
var tok=null;
try{
  for(var i=0;i<localStorage.length;i++){
    var k=localStorage.key(i);
    if(/^sb-.+-auth-token$/.test(k)){
      var v=JSON.parse(localStorage.getItem(k)||"null");
      if(v&&(v.refresh_token||v.access_token)){tok=v;break}
    }
  }
}catch(e){}
/* ---- Menu: tampilan LENGKAP setelah login. Sebelum login menu tetap seperti HTML bawaan (tidak disentuh di sini).
   Hanya menambah item lewat JS; HTML halaman, judul, dan data sitelink tidak diubah. ---- */
(function(){
var acc=document.querySelector("#mm .mm-acc");if(!acc||acc.dataset.nvx)return;acc.dataset.nvx="1";
var hasTok=false;
try{for(var i=0;i<localStorage.length;i++){if(/^sb-.+-auth-token$/.test(localStorage.key(i))){hasTok=true;break}}}catch(e){}
if(!hasTok)return;
var en=/^en/i.test(document.documentElement.lang||"");
var L=en
  ?{msg:"Messages",sav:"Saved events",evt:"My events",out:"Log out",sec:"Community & services",friend:"Find a buddy",comm:"Community",tix:"Ticket transfer",help:"Help center"}
  :{msg:"Pesan",sav:"Event Tersimpan",evt:"Event saya",out:"Keluar",sec:"Komunitas & Layanan",friend:"Cari Teman",comm:"Komunitas",tix:"Pindah Tiket",help:"Pusat Bantuan"};
/* ikon bulat yang sama dengan item menu lain (sprite gw-* ada di setiap halaman) */
function item(href,icon,tone,txt,cls){
  var a=document.createElement("a");a.href=href;if(cls)a.className=cls;
  a.innerHTML='<span class="gwc"><svg class="gi '+tone+'" aria-hidden="true"><use href="#'+icon+'"/></svg></span>';
  a.appendChild(document.createTextNode(txt));return a;
}
var share=acc.querySelector(".mm-share,#pgShare");
/* "Tersimpan" bila sudah ada di menu lain: pindahkan, jangan dobel */
var sv=document.querySelector('#mm a[href="event?kat=tersimpan"]');
if(!sv)sv=item("event?kat=tersimpan","gw-simpan","k5",L.sav,"mm-sav");else sv.classList.add("mm-sav");
var items={
  msg:item("pesan","gw-pesan","k4",L.msg,"mm-msg"),   /* kelas mm-msg: lencana pesan belum dibaca (navauth + chat-live) otomatis menempel */
  sav:sv,
  evt:item("ajukan#mineBox","gw-riwayat","k6",L.evt,"mm-evt")
};
var out=item("./","gw-keluar","k6",L.out,"mm-out");
/* ikon Keluar: sprite sendiri (tidak ada di gw-*), dua-warna seperti ikon lain */
if(!document.getElementById("gw-keluar")){
  var sp=document.createElementNS("http://www.w3.org/2000/svg","svg");
  sp.setAttribute("width","0");sp.setAttribute("height","0");sp.setAttribute("aria-hidden","true");sp.style.position="absolute";
  sp.innerHTML='<symbol id="gw-keluar" viewBox="0 0 24 24"><rect class="iaw" x="3.5" y="3" width="10" height="18" rx="2.5"/><path class="iaos" d="M10.5 12H21M17.5 8l3.5 4-3.5 4"/></symbol>';
  document.body.appendChild(sp);
}
out.querySelector("svg").setAttribute("class","gi k6");
/* urutan tetap, walau "Ajakan saya" (#ajMy, dibuat skrip lain) muncul belakangan */
function order(){
  var seq=[acc.querySelector(".mm-login"),acc.querySelector(".mm-me"),items.msg,items.sav,items.evt,document.getElementById("ajMy"),share,out];
  var cur=[].slice.call(acc.children).filter(function(n){return n.tagName!=="H3"});
  var want=seq.filter(Boolean),same=want.length===cur.length&&want.every(function(n,i){return cur[i]===n});
  if(same)return;
  want.forEach(function(n){acc.appendChild(n)});
}
order();
try{new MutationObserver(function(){order()}).observe(acc,{childList:true})}catch(e){}
/* bagian tambahan khusus yang sudah login */
if(!document.getElementById("mmNvx")){
  var sec=document.createElement("section");sec.id="mmNvx";
  var h=document.createElement("h3");h.textContent=L.sec;sec.appendChild(h);
  sec.appendChild(item("teman","gw-teman","k5",L.friend));
  sec.appendChild(item("komunitas","gw-komunitas","k6",L.comm));
  sec.appendChild(item("tiket","gw-tiket","k4",L.tix));
  sec.appendChild(item("bantuan","gw-bantuan","k1",L.help));
  acc.parentNode.insertBefore(sec,acc.nextSibling);
}
out.addEventListener("click",function(ev){
  ev.preventDefault();
  var go=function(){location.href="./"};
  try{if(window.sb&&window.sb.auth){window.sb.auth.signOut().then(go,go);return}}catch(e){}
  try{Object.keys(localStorage).forEach(function(k){if(/^sb-.+-auth-token$/.test(k))localStorage.removeItem(k)})}catch(e){}
  go();
});
})();

/* ---- Menu (HANYA setelah login): kartu profil, "event berikutnya", dan ringkasan "perlu perhatian".
   Dibuat lewat JS dan hanya bila ada sesi login. HTML halaman, judul, dan data sitelink tidak diubah; menu sebelum login tetap seperti bawaan.
   Data diambil malas (saat menu pertama kali dibuka), seperlunya, dengan cache pendek supaya hemat egress Supabase. ---- */
(function(){
var mm=document.getElementById("mm"),g=mm&&mm.querySelector(".mm-g");
if(!g||!tok||g.dataset.nvt)return;g.dataset.nvt="1";
var C=window.IB_CONFIG||{},en=/^en/i.test(document.documentElement.lang||"");
function pl(n,one,many){return String(n)==="1"?one:many}
var T=en?{me:"My profile",next:"Next event",now:"Happening now",today:"Today",tom:"Tomorrow",inN:function(n){return "in "+n+" days"},att:"Needs your attention",
  msg:function(n){return n+pl(n," unread message"," unread messages")},aj:function(n){return n+pl(n," join request waiting"," join requests waiting")},
  pend:function(n){return n+pl(n," event submission under review"," event submissions under review")},rej:function(n){return n+pl(n," event submission rejected, see why"," event submissions rejected, see why")}}
 :{me:"Profil Saya",next:"Event berikutnya",now:"Sedang berlangsung",today:"Hari ini",tom:"Besok",inN:function(n){return n+" hari lagi"},att:"Perlu perhatian",
  msg:function(n){return n+" pesan belum dibaca"},aj:function(n){return n+" permintaan gabung menunggu"},
  pend:function(n){return n+" pengajuan event menunggu tinjauan"},rej:function(n){return n+" pengajuan event ditolak, lihat alasannya"}};
var U=tok.user||(tok.currentSession&&tok.currentSession.user)||{},M=U.user_metadata||{},uid=U.id||"";
var nick=M.nickname||M.full_name||M.name||(U.email?U.email.split("@")[0]:"");
var photo=M.avatar_url||M.picture||"";

/* gaya: hanya disuntikkan saat login */
var st=document.createElement("style");st.id="nvx-style";
st.textContent=".mm-g a.nvx-me{gap:12px;padding:12px 14px;margin:0 0 10px;border:1px solid color-mix(in srgb,var(--brand) 22%,var(--line));border-radius:14px;background:color-mix(in srgb,var(--brand) 7%,var(--bg))}"
+".mm-g a.nvx-me:hover,.mm-g a.nvx-me:focus-visible{background:color-mix(in srgb,var(--brand) 12%,var(--bg));color:inherit}"
+".mm-g a.nvx-me::after{content:\"\\203A\";flex:none;color:var(--mute);font-size:22px;line-height:1}"
+".nvx-av{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--brand) center/cover no-repeat;color:var(--brand-ink,#fff);font:700 18px/1 var(--f)}"
+".nvx-tx{flex:1;min-width:0;display:grid;gap:2px}"
+".nvx-tx b{font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
+".nvx-tx small{font-size:12px;font-weight:500;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
+".mm-g a.nvx-next{margin:0 0 10px;padding:10px 12px;border:1px solid var(--line);border-radius:14px;background:var(--side)}"
+".mm-g a.nvx-next .nvx-tx small{color:var(--brand);font-weight:600}"
+".mm-g a.nvx-next .nvx-tx b{font-weight:600;font-size:14px}"
+".mm-g section.nvx-att{grid-template-columns:minmax(0,1fr)!important}"
+".mm-g a.nvx-next[hidden],.mm-g section.nvx-att[hidden]{display:none!important}";
document.head.appendChild(st);

function mk(href,icon,tone,txt){
  var a=document.createElement("a");a.href=href;
  a.innerHTML='<span class="gwc"><svg class="gi '+tone+'" aria-hidden="true"><use href="#'+icon+'"/></svg></span>';
  a.appendChild(document.createTextNode(txt));return a;
}
/* 1) kartu profil */
var me=document.createElement("a");me.className="nvx-me";me.href="profil";
me.innerHTML='<span class="nvx-av" aria-hidden="true"></span><span class="nvx-tx"><b></b><small></small></span>';
var av=me.querySelector(".nvx-av"),nm=me.querySelector("b"),sub=me.querySelector("small");
function setName(n){nick=n||nick;nm.textContent=nick||T.me;if(!av.style.backgroundImage)av.textContent=(nick||"?").charAt(0).toUpperCase()}
function setPhoto(u){
  if(!/^https:\/\//i.test(u||""))return;
  var im=new Image();/* dimuat dulu: bila gagal, inisial tetap tampil */
  im.onload=function(){av.style.backgroundImage='url("'+u.replace(/["\\\n\r]/g,"")+'")';av.textContent=""};
  im.src=u;
}
function setSub(){
  var c="";try{var l=JSON.parse(localStorage.getItem("gwm_loc")||"null");if(l&&l.city&&l.city!=="semua")c=String(l.city)}catch(e){}
  sub.textContent=c||U.email||"";
}
setName();setSub();setPhoto(photo);
/* 2) event berikutnya dari yang disimpan */
var nx=document.createElement("a");nx.className="nvx-next";nx.hidden=true;nx.href="event-terdekat";
nx.innerHTML='<span class="gwc"><svg class="gi k4" aria-hidden="true"><use href="#gw-event"/></svg></span><span class="nvx-tx"><small></small><b></b></span>';
/* 3) perlu perhatian */
var at=document.createElement("section");at.className="nvx-att";at.hidden=true;
var ah=document.createElement("h3");ah.textContent=T.att;at.appendChild(ah);
g.insertBefore(at,g.firstChild);g.insertBefore(nx,at);g.insertBefore(me,nx);

var sub_={pending:0,rejected:0};
function refreshAtt(){
  var rows=[],nb=document.querySelector("#mm .mm-msg .nb"),an=document.querySelector("#ajMy .ajn:not([hidden])");
  if(nb&&nb.textContent.trim())rows.push(mk("pesan","gw-pesan","k4",T.msg(nb.textContent.trim())));
  if(an&&an.textContent.trim()&&an.textContent.trim()!=="0"){
    var r=mk("teman","gw-teman","k5",T.aj(an.textContent.trim()));
    r.addEventListener("click",function(ev){var b=document.getElementById("ajMy");if(b){ev.preventDefault();b.click()}});
    rows.push(r)}
  if(sub_.pending>0)rows.push(mk("ajukan#mineBox","gw-riwayat","k6",T.pend(sub_.pending)));
  if(sub_.rejected>0)rows.push(mk("ajukan#mineBox","gw-ajukan","k6",T.rej(sub_.rejected)));
  while(at.children.length>1)at.removeChild(at.lastChild);
  rows.forEach(function(r){at.appendChild(r)});
  at.hidden=!rows.length;
}
var tm=null;function later(){clearTimeout(tm);tm=setTimeout(refreshAtt,120)}
try{var acc=g.querySelector(".mm-acc");if(acc)new MutationObserver(later).observe(acc,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["hidden"]})}catch(e){}

/* ---- pengambilan data (malas, saat menu dibuka) ---- */
function access(){
  try{if(window.sb&&window.sb.auth)return window.sb.auth.getSession().then(function(r){return r.data&&r.data.session&&r.data.session.access_token||tok.access_token||null},function(){return tok.access_token||null})}catch(e){}
  return Promise.resolve(tok.access_token||null);
}
function rest(path){
  if(!C.SUPABASE_URL||!uid)return Promise.reject(new Error("noconf"));
  return access().then(function(a){
    if(!a)throw new Error("noauth");
    return fetch(C.SUPABASE_URL+"/rest/v1/"+path,{headers:{apikey:C.SUPABASE_ANON_KEY,Authorization:"Bearer "+a}}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})})}
function cget(k,ttl){try{var v=JSON.parse(sessionStorage.getItem(k)||"null");if(v&&v.u===uid&&Date.now()-v.t<ttl)return v.d}catch(e){}return null}
function cput(k,d){try{sessionStorage.setItem(k,JSON.stringify({u:uid,t:Date.now(),d:d}))}catch(e){}}
var profDone=false,subBusy=false;
function loadProfile(){
  if(profDone)return;profDone=true;
  var c=cget("gwm_nvx_prof",10*60*1000);
  var use=function(d){if(!d)return;setName(d.nickname);setPhoto(d.avatar_url)};
  if(c)return use(c);
  rest("profiles?select=nickname,avatar_url&id=eq."+encodeURIComponent(uid)).then(function(a){var d=(a&&a[0])||{};cput("gwm_nvx_prof",d);use(d)}).catch(function(){});
}
function loadSub(){
  var c=cget("gwm_nvx_sub",5*60*1000);
  if(c){sub_=c;return refreshAtt()}
  if(subBusy)return;subBusy=true;
  rest("event_submissions?select=created_at,events(status)&user_id=eq."+encodeURIComponent(uid)).then(function(rows){
    var lim=Date.now()-30*864e5,p=0,x=0;
    (rows||[]).forEach(function(r){var s=r.events&&r.events.status;
      if(s==="pending"||s==="draft")p++;
      else if(s==="rejected"&&Date.parse(r.created_at)>=lim)x++});/* ditolak: hanya 30 hari terakhir, supaya tidak tampil selamanya */
    sub_={pending:p,rejected:x};cput("gwm_nvx_sub",sub_);refreshAtt();
  }).catch(function(){}).then(function(){subBusy=false});
}
function dayNum(s){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s||""));return m?Date.UTC(+m[1],+m[2]-1,+m[3])/864e5:NaN}
function showNext(list){
  var ids=[];try{ids=JSON.parse(localStorage.getItem("ib_saved")||"[]").map(String)}catch(e){}
  if(!ids.length||!list){nx.hidden=true;return}
  var td=dayNum(new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Jakarta"})),best=null,bk=0;
  list.forEach(function(e){
    if(ids.indexOf(String(e.id))<0)return;
    var s=dayNum(e.event_date),f=dayNum(e.end_date||e.event_date);
    if(isNaN(s))return;if(isNaN(f)||f<s)f=s;
    if(f<td)return;
    var k=s<td?td:s;if(!best||k<bk||(k===bk&&s<best.s)){best={e:e,s:s,k:k};bk=k}
  });
  if(!best){nx.hidden=true;return}
  var d=best.s-td,lab=d<0?T.now:d===0?T.today:d===1?T.tom:T.inN(d),e=best.e;
  nx.querySelector("small").textContent=T.next+" · "+lab;
  nx.querySelector("b").textContent=(en&&e.title_en)||e.title||"";
  nx.href=e.slug?"e/"+encodeURIComponent(e.slug):"event?e="+encodeURIComponent(e.id);
  nx.hidden=false;
}
function loadNext(){
  var ids=[];try{ids=JSON.parse(localStorage.getItem("ib_saved")||"[]")}catch(e){}
  if(!ids.length){nx.hidden=true;return}
  if(window.IB_loadEvents){window.IB_loadEvents().then(showNext,function(){nx.hidden=true});return}
  try{var c=JSON.parse(sessionStorage.getItem("gwm_events_v1")||"null");showNext(c&&c.d)}catch(e){nx.hidden=true}
}
function onOpen(){setSub();loadProfile();loadNext();loadSub();refreshAtt()}
try{new MutationObserver(function(){if(!mm.hidden)onOpen()}).observe(mm,{attributes:true,attributeFilter:["hidden"]})}catch(e){}
})();

if(!tok)return;

var acc=document.getElementById("tbAccBtn");
var msgBtn=document.getElementById("tbMsgBtn");
var msgBadge=document.getElementById("tbMsgBadge");
var tr=window.IB_T||function(k){return k};

if(acc){
  acc.href="profil";
  acc.classList.add("is-in");
  acc.setAttribute("aria-label",tr("nav_prof_aria")||tr("nav_profile")||"Profil");
  var nick="";
  try{
    var u=tok.user||(tok.currentSession&&tok.currentSession.user);
    nick=(u&&u.user_metadata&&(u.user_metadata.nickname||u.user_metadata.full_name))||(u&&u.email?u.email.split("@")[0]:"");
  }catch(e){}
  var sp=acc.querySelector("span");
  if(sp)sp.textContent=nick?nick.slice(0,14):(tr("nav_profile")||"Profil");
}
if(msgBtn)msgBtn.hidden=false;

var m=document.querySelector("#mm .mm-msg");
var C=window.IB_CONFIG||{};
if(tok.access_token&&(!tok.expires_at||tok.expires_at*1000>Date.now())&&C.SUPABASE_URL){
  fetch(C.SUPABASE_URL+"/rest/v1/rpc/chat_unread",{
    method:"POST",
    headers:{apikey:C.SUPABASE_ANON_KEY,Authorization:"Bearer "+tok.access_token,"Content-Type":"application/json"},
    body:"{}"
  })
  .then(function(r){return r.ok?r.json():0})
  .then(function(n){
    n=+n||0;
    if(n>0){
      var txt=n>99?"99+":String(n);
      if(m){var b=document.createElement("b");b.className="nb";b.textContent=txt;m.appendChild(b)}
      if(msgBadge){msgBadge.textContent=txt;msgBadge.hidden=false}
      var ic=document.querySelector(".mm-ico");if(ic)ic.dataset.m="1";
    }
  }).catch(function(){});
}
})();
