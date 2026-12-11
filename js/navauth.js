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
