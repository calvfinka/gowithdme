/* Kata sandi di halaman akun: tampil/sembunyi, indikator kekuatan, atur/ubah kata sandi, dan kartu kelengkapan akun.
   Memakai global dari supa.js (sb, $, msg, getMe, friendlyErr) dan IB_SignupCore. Dipanggil dari auth.js lewat IB_PW.refresh(m) dan IB_PW.checklist(d). */
(function(){
var tr=window.IB_T||function(k){return k},SC=window.IB_SignupCore||{};
var PHONE=/@phone\.jurkon\.my\.id$/;
function pwStrength(p,ctx){
  p=String(p||"");if(!p)return{n:0};
  var cls=(/[a-z]/.test(p)?1:0)+(/[A-Z]/.test(p)?1:0)+(/\d/.test(p)?1:0)+(/[^A-Za-z0-9]/.test(p)?1:0);
  var n=0;if(p.length>=8)n=1;if(p.length>=10&&cls>=2)n=2;if(p.length>=12&&cls>=3)n=3;if(p.length>=14&&cls>=3)n=4;
  if(p.length<8||(SC.passIssue&&SC.passIssue(p,ctx||{})))n=Math.min(n,1);
  return{n:Math.max(n,1),short:p.length<8}}
function hasPassword(u){
  if(!u)return false;
  if(u.user_metadata&&u.user_metadata.has_password)return true;
  return(u.identities||[]).some(function(i){return i.provider==="email"})&&!PHONE.test(u.email||"")}
/* ---- tampil/sembunyi + meter pada semua kolom password ---- */
function enhance(){
  [].forEach.call(document.querySelectorAll('input[type="password"]'),function(inp){
    if(inp.dataset.pwx)return;inp.dataset.pwx="1";
    var w=document.createElement("span");w.className="pw-wrap";inp.parentNode.insertBefore(w,inp);w.appendChild(inp);
    var b=document.createElement("button");b.type="button";b.className="pw-eye";b.setAttribute("aria-label",tr("pw_show"));b.setAttribute("aria-pressed","false");
    b.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
    b.onclick=function(){var on=inp.type==="password";inp.type=on?"text":"password";b.setAttribute("aria-pressed",on?"true":"false");b.setAttribute("aria-label",tr(on?"pw_hide":"pw_show"));b.classList.toggle("on",on)};
    w.appendChild(b);
    if(inp.hasAttribute("data-meter")){
      var m=document.createElement("span");m.className="pw-meter";m.hidden=true;m.setAttribute("aria-live","polite");
      m.innerHTML="<i></i><i></i><i></i><i></i><em></em>";w.parentNode.insertBefore(m,w.nextSibling);
      inp.addEventListener("input",function(){
        var ctx={email:(($("rEmail")||{}).value||""),nick:(($("rNick")||{}).value||"")},s=pwStrength(inp.value,ctx);
        m.hidden=!inp.value;m.dataset.n=s.n||0;m.querySelector("em").textContent=s.n?tr("pw_s_"+s.n):""})}})}
enhance();
/* ---- atur / ubah kata sandi (Pengaturan > Email & keamanan) ---- */
var cur=null,needNonce=false;
function fe(id,key){var e=$(id);if(!e)return;e.textContent=key?tr(key):"";e.hidden=!key}
function render(m){
  var box=$("pwBox");if(!box)return;cur=m;
  var u=m.user,phone=PHONE.test(u.email||""),has=hasPassword(u);
  box.hidden=false;
  $("pwBadge").textContent=tr(has?"pw_on":"pw_off");$("pwBadge").className="badge"+(has?" ok":"");
  $("pwSub").textContent=tr(phone?"pw_sub_phone":has?"pw_sub_has":"pw_sub_none");
  $("fPass").hidden=phone;
  $("pwCurL").hidden=!has;$("pwForgot").hidden=!has;
  $("pwBtn").textContent=tr(has?"pw_btn_change":"pw_btn_set")}
function done(has){
  ["pwCur","pwNew","pwNew2","pwNonce"].forEach(function(i){$(i).value=""});
  [].forEach.call(document.querySelectorAll("#fPass .pw-meter"),function(x){x.hidden=true});
  needNonce=false;$("pwNonceL").hidden=true;
  msg(tr(has?"pw_ok_change":"pw_ok_set"),"ok");toast(tr(has?"pw_ok_change":"pw_ok_set"));
  getMe().then(function(m){if(m){render(m);checklist()}})}
if($("fPass")){
  ["pwCur","pwNew","pwNew2"].forEach(function(id){var i=$(id);i.addEventListener("input",function(){fe("e"+id.charAt(0).toUpperCase()+id.slice(1))})});
  $("fPass").onsubmit=function(e){e.preventDefault();
    var m=cur;if(!m)return;
    var has=hasPassword(m.user),c=$("pwCur").value,p=$("pwNew").value,p2=$("pwNew2").value,btn=$("pwBtn");
    fe("ePwCur");fe("ePwNew");fe("ePwNew2");
    if(has&&!c){fe("ePwCur","pw_e_cur");return $("pwCur").focus()}
    var nick=(m.profile&&m.profile.nickname)||"",bad=!p?"su_e_pass_need":p.length<8?"su_e_pass_short":(SC.passIssue&&SC.passIssue(p,{email:m.user.email,nick:nick}))||"";
    if(bad){fe("ePwNew",bad);return $("pwNew").focus()}
    if(has&&c===p){fe("ePwNew","pw_e_same");return $("pwNew").focus()}
    if(p!==p2){fe("ePwNew2","pw_e_mismatch");return $("pwNew2").focus()}
    btn.disabled=true;msg(tr("processing"));
    function save(){
      var up={password:p,data:{has_password:true}};
      if(needNonce&&$("pwNonce").value.trim())up.nonce=$("pwNonce").value.trim();
      return sb.auth.updateUser(up).then(function(r){
        btn.disabled=false;
        if(r.error){
          var raw=String(r.error.message||"")+" "+(r.error.code||"");
          if(/reauth/i.test(raw)){needNonce=true;$("pwNonceL").hidden=false;$("pwNonce").focus();
            return sb.auth.reauthenticate().then(function(){msg(tr("pw_reauth"),"ok")},function(x){msg(friendlyErr(x),"err")})}
          if(/same_password|different from the old/i.test(raw)){fe("ePwNew","pw_e_same");msg("");return}
          return msg(friendlyErr(r.error),"err")}
        done(has)})}
    var go=has?new Promise(function(ok){IB_CAPTCHA(btn,ok,function(){btn.disabled=false;msg("")})}).then(function(token){
      return sb.auth.signInWithPassword({email:m.user.email,password:c,options:{captchaToken:token}})}).then(function(r){
        if(r.error&&IB_CAPTCHA.isError(r.error)){btn.disabled=false;msg(IB_CAPTCHA.message,"err");return null}
        if(r.error){btn.disabled=false;msg("");fe("ePwCur","pw_e_cur_bad");$("pwCur").focus();return null}
        return save()}):save();
    go.catch(function(x){btn.disabled=false;msg(friendlyErr(x),"err")})};
  $("pwForgot").onclick=function(){var m=cur;if(!m)return;var b=this;b.disabled=true;
    IB_CAPTCHA(b,function(token){
    sb.auth.resetPasswordForEmail(m.user.email,{redirectTo:location.origin+location.pathname,captchaToken:token}).then(function(r){
      b.disabled=false;msg(r.error?friendlyErr(r.error):tr("pw_reset_sent",{e:m.user.email}),r.error?"err":"ok")})},function(){b.disabled=false})}}
/* ---- kartu kelengkapan akun ---- */
var extra=null;
function checklist(d){
  if(d)extra=d;
  var box=$("ckBox");if(!box||!cur||!extra)return;
  var p=cur.profile||{},ph=PHONE.test(cur.user.email||"");
  var items=[["ck_city","s-basic",!!p.city_id],["ck_int","s-about",!!(extra.interests&&extra.interests.length)],["ck_bio","s-about",!!(extra.bio&&String(extra.bio).trim())]];
  if(!ph)items.push(["ck_pass","s-acct",hasPassword(cur.user)]);
  var n=items.filter(function(i){return i[2]}).length,t=items.length;
  if(n===t){box.hidden=true;return}
  box.hidden=false;
  var h='<div class="ck-top"><h3>'+esc(tr("ck_h"))+'</h3><span class="meta">'+esc(tr("ck_n",{n:n,t:t}))+'</span></div><div class="ck-bar" role="progressbar" aria-valuemin="0" aria-valuemax="'+t+'" aria-valuenow="'+n+'"><i style="width:'+Math.round(n/t*100)+'%"></i></div><ul class="ck-list">';
  items.forEach(function(i){h+='<li class="'+(i[2]?"ok":"")+'"><span class="ck-dot" aria-hidden="true">'+(i[2]?"✓":"")+'</span><span>'+esc(tr(i[0]))+'</span>'+(i[2]?"":'<button type="button" class="lnk" data-go="'+i[1]+'">'+esc(tr("ck_go"))+'</button>')+'</li>'});
  box.innerHTML=h+"</ul>"}
if($("ckBox"))$("ckBox").onclick=function(ev){var b=ev.target.closest("[data-go]");if(!b)return;var el=$(b.dataset.go);if(el&&el.scrollIntoView)el.scrollIntoView({behavior:"smooth",block:"start"})};
window.IB_PW={refresh:function(m){render(m);checklist()},checklist:checklist,strength:pwStrength,hasPassword:hasPassword};
})();
