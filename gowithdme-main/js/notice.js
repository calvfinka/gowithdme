/* Pemberitahuan & sambutan permanen di halaman Pesan. Aturan ditegakkan di supabase/schema_notice.sql.
   Dirender di #nRoot, terpisah dari #pRoot (yang disegarkan tiap 15 detik) supaya balasan yang sedang diketik tidak terhapus. */
(function(){
var tr=window.IB_T||function(k){return k},lang=window.IB_LANG==="en"?"en":"id";
var box=document.getElementById("nRoot");
if(!box||!window.sb)return;
var Q=new URLSearchParams(location.search);
if(Q.get("t")||Q.get("u"))return;               // hanya di kotak masuk, bukan di dalam percakapan
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function toast(m){var t=document.getElementById("toast");if(!t)return;t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove("on")},Math.max(2800,m.length*60))}
function err(e){return window.IB_ErrText?IB_ErrText(e):(e&&e.message)||tr("ms_err")}
function card(n){
  var go=n.kind==="welcome"?'<div class="row nt-go"><a class="btn sm" href="profil">'+esc(tr("nt_go_profile"))+'</a><a class="btn ghost sm" href="teman">'+esc(tr("nt_go_invites"))+'</a><a class="btn ghost sm" href="alat">'+esc(tr("nt_go_tools"))+'</a></div>':"";
  return'<div class="card nt" data-id="'+esc(n.id)+'"><h3>'+(n.read_at?"":'<i class="nt-dot" aria-hidden="true"></i>')+esc(n["title_"+lang])+'</h3>'
   +'<small class="meta">'+esc(tr("nt_from"))+'</small><p class="nt-b">'+esc(n["body_"+lang])+'</p>'+go
   +'<div class="row"><button class="btn ghost sm" type="button" data-a="reply">'+esc(tr("nt_reply"))+'</button><button class="btn ghost sm" type="button" data-a="close">'+esc(tr("nt_close"))+'</button></div>'
   +'<div class="nt-rp" hidden><textarea rows="3" maxlength="1000" placeholder="'+esc(tr("nt_ph"))+'" aria-label="'+esc(tr("nt_reply"))+'"></textarea><div class="row"><button class="btn sm" type="button" data-a="send">'+esc(tr("nt_send"))+'</button></div></div></div>'}
box.addEventListener("click",function(ev){
  var b=ev.target.closest("[data-a]");if(!b)return;
  var c=b.closest(".nt"),id=c.dataset.id,a=b.dataset.a;
  if(a==="reply"){var p=c.querySelector(".nt-rp");p.hidden=!p.hidden;if(!p.hidden)p.querySelector("textarea").focus();return}
  if(a==="close"){sb.rpc("notice_mark",{p_id:id,p_action:"dismiss"}).then(function(r){if(r.error)return toast(err(r.error));c.remove();if(!box.querySelector(".nt"))box.innerHTML=""});return}
  if(a==="send"){
    var ta=c.querySelector("textarea"),v=ta.value.trim();if(!v)return;
    b.disabled=true;
    sb.rpc("notice_reply",{p_notice:id,p_body:v}).then(function(r){
      b.disabled=false;
      if(r.error)return toast(err(r.error));
      ta.value="";c.querySelector(".nt-rp").hidden=true;toast(tr("nt_sent"));
    },function(e){b.disabled=false;toast(err(e))});
  }
});
sb.auth.getSession().then(function(s){
  if(!s.data.session)return;
  sb.rpc("notice_list").then(function(r){
    if(r.error||!r.data||!r.data.length)return;      // belum ada, atau SQL belum dijalankan: diam saja
    box.innerHTML='<h2 class="kh">'+esc(tr("nt_h"))+'</h2>'+r.data.map(card).join("");
    r.data.forEach(function(n){if(!n.read_at)sb.rpc("notice_mark",{p_id:n.id,p_action:"read"})});   // sudah tampil = dibaca (titik biru hilang saat dimuat ulang)
  });
});
})();
