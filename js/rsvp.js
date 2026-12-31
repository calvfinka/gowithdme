/* RSVP "Aku Mau Datang" di halaman event statis. Memakai event_interests lewat RPC set_interest.
   Niat RSVP tamu disimpan di localStorage (bukan di URL) supaya tautan yang dibagikan tidak bisa me-RSVP orang lain. */
(function(){
var bar=document.querySelector(".rsvp-bar[data-id]");if(!bar)return;
var btn=bar.querySelector(".rsvp-btn"),count=bar.querySelector(".rsvp-count"),note=bar.querySelector(".rsvp-msg");
var id=bar.getAttribute("data-id"),slug=bar.getAttribute("data-slug"),en=document.documentElement.lang==="en";
var KEY="gwm_rsvp",on=false,user=null,busy=false;
var T=en?{go:"I want to go",on:"You're going ✓",n:" going",zero:"Be the first to go",cancel:"tap the button to cancel",err:"Something went wrong. Try again."}
  :{go:"Aku mau datang",on:"Kamu mau datang ✓",n:" orang mau datang",zero:"Jadi yang pertama mau datang",cancel:"tap tombol untuk batalkan",err:"Gagal. Coba lagi."};
if(!window.sb){btn.hidden=true;return}
function paint(){btn.textContent=on?T.on:T.go;btn.setAttribute("aria-pressed",on)}
function fail(e){note.textContent=(!en&&e&&/^(Masuk|Event|Maksimal)/.test(e.message))?e.message:T.err;note.hidden=false}
function loadCount(){return sb.from("event_social").select("interested").eq("event_id",id).maybeSingle().then(function(r){
  if(r.error)return;
  if(!r.data){btn.hidden=true;count.textContent="";return}   /* event sudah selesai atau tidak tayang lagi */
  var n=+r.data.interested||0;count.textContent=n?n+T.n+(on?" · "+T.cancel:""):T.zero})}
function pending(){try{var v=JSON.parse(localStorage.getItem(KEY)||"null");return v&&v.id===id&&Date.now()-v.t<864e5}catch(e){return false}}
function forget(){try{localStorage.removeItem(KEY)}catch(e){}}
function set(value){busy=true;btn.disabled=true;note.hidden=true;
  return sb.rpc("set_interest",{p_event:id,p_on:value}).then(function(r){
    if(r.error)return fail(r.error);on=value;paint()},fail).then(function(){busy=false;btn.disabled=false;return loadCount()})}
btn.onclick=function(){
  if(busy)return;
  if(!user){try{localStorage.setItem(KEY,JSON.stringify({id:id,t:Date.now()}))}catch(e){}
    location.href="../login?next="+encodeURIComponent("e/"+slug);return}
  set(!on)};
btn.disabled=true;
sb.auth.getSession().then(function(r){
  user=r.data.session&&r.data.session.user;
  if(!user){btn.disabled=false;return loadCount()}
  return sb.from("event_interests").select("event_id").eq("event_id",id).eq("user_id",user.id).maybeSingle().then(function(m){
    on=!!m.data;paint();btn.disabled=false;
    if(pending()){forget();if(!on)return set(true)}
    return loadCount()})
}).catch(function(e){btn.disabled=false;fail(e)});
/* kembali lewat tombol Back: muat ulang status */
addEventListener("pageshow",function(e){if(e.persisted)location.reload()});
})();
