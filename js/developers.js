/* Dasbor developer API GoWithDME: daftar aplikasi, terbitkan/cabut kunci. Tulis hanya lewat RPC (api_app_submit, api_key_issue, api_key_revoke);
   baca aplikasi dan kunci milik sendiri lewat RLS. Kunci polos hanya tampil sekali di dialog dan tidak pernah disimpan di halaman/storage. */
(function(){
var tr=window.IB_T||function(k){return k};
var C=window.IB_DevCore;
if(!window.sb||!C){msg(!window.supabase?tr("a_lib"):!(window.IB_CONFIG&&IB_CONFIG.SUPABASE_URL)?tr("a_cfg"):tr("a_notready"),"err");return}
var me=null,apps=[],keys={},busy=false;
function toast(m){var t=$("toast");t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove("on")},2600)}
function fdate(s){try{return new Date(s).toLocaleDateString(tr("locale"),{day:"numeric",month:"short",year:"numeric"})}catch(e){return s||""}}
function num(n){return n==null?"-":Number(n).toLocaleString(tr("numloc"))}
var ST={pending:tr("dvj_st_pending"),approved:tr("dvj_st_approved"),rejected:tr("dvj_st_rejected"),suspended:tr("dvj_st_suspended")};
var KS={active:tr("dvj_k_active"),revoked:tr("dvj_k_revoked"),expired:tr("dvj_k_expired")};

function keyHtml(k){
  var st=C.keyState(k);
  return'<div class="dv-key"><div><code>'+esc(C.prefixLabel(k.key_prefix))+'</code>'
   +' <span class="badge '+(st==="active"?"pub":"")+'">'+esc(KS[st])+'</span>'
   +'<div class="meta">'+esc(tr("dvj_k_created"))+' '+esc(fdate(k.created_at))
   +' · '+esc(k.expires_at?tr("dvj_k_exp")+" "+fdate(k.expires_at):tr("dvj_k_noexp"))
   +' · '+esc(k.last_used_at?tr("dvj_k_used")+" "+fdate(k.last_used_at):tr("dvj_k_unused"))+'</div></div>'
   +(st==="active"?'<button class="btn ghost sm" type="button" data-a="revoke" data-id="'+esc(k.id)+'">'+esc(tr("dvj_revoke"))+'</button>':'')+'</div>';
}
function appHtml(a){
  var ks=keys[a.id]||[],ok=a.status==="approved",bad=a.status==="rejected"||a.status==="suspended";
  return'<div class="dv-app"><h3>'+esc(a.name)+'</h3>'
   +'<div class="meta"><span class="badge '+(ok?"pub":"")+'">'+esc(ST[a.status]||a.status)+'</span> · '+esc(fdate(a.created_at))
   +(a.site_url?' · '+esc(a.site_url):'')+'</div>'
   +'<div class="meta">'+esc(tr("dvj_scopes"))+': '+esc((ok?a.scopes:a.scopes_wanted||[]).join(", ")||"-")+'</div>'
   +(ok?'<div class="meta">'+esc(tr("dvj_limits",{m:num(a.rate_per_min),d:num(a.daily_quota)}))+'</div>':'')
   +(a.status==="pending"?'<div class="meta">'+esc(tr("dvj_wait"))+'</div>':'')
   +(bad?'<div class="meta" style="color:var(--err)">'+esc(tr("dvj_reason"))+': '+esc(a.review_note||"-")+'</div>':'')
   +(ok?ks.map(keyHtml).join("")
     +'<div class="row" style="margin-top:8px"><button class="btn sm" type="button" data-a="issue" data-id="'+esc(a.id)+'"'+(C.canIssue(a,ks)?"":" disabled")+'>'+esc(tr("dvj_issue"))+'</button>'
     +(C.canIssue(a,ks)?'':'<span class="meta">'+esc(tr("dvj_max_keys"))+'</span>')+'</div>':'')
   +'</div>';
}
function render(){$("apps").innerHTML=apps.length?apps.map(appHtml).join(""):'<div class="empty">'+esc(tr("dvj_none"))+'</div>'}
function load(){
  return sb.from("api_apps").select("id,name,site_url,status,scopes,scopes_wanted,rate_per_min,daily_quota,review_note,created_at").eq("owner_id",me.user.id).order("created_at",{ascending:false})
   .then(function(r){
     if(r.error){msg(r.error.message,"err");return}
     apps=r.data||[];keys={};
     var ids=apps.filter(function(a){return a.status==="approved"}).map(function(a){return a.id});
     if(!ids.length){render();return}
     return sb.from("api_keys").select("id,app_id,key_prefix,created_at,expires_at,revoked_at,last_used_at").in("app_id",ids).order("created_at",{ascending:false})
      .then(function(k){(k.data||[]).forEach(function(x){(keys[x.app_id]=keys[x.app_id]||[]).push(x)});render()});
   });
}

/* ---- dialog kunci (tampil sekali) ---- */
function showKey(key){
  var dlg=document.createElement("dialog");dlg.className="aqd";
  dlg.innerHTML='<form method="dialog" class="aqf"><h3>'+esc(tr("dvj_key_h"))+'</h3><p>'+esc(tr("dvj_key_p"))+'</p>'
   +'<input class="dv-keybox" type="text" readonly aria-label="'+esc(tr("dvj_key_h"))+'">'
   +'<div class="row" style="margin-top:10px"><button class="btn ghost sm" type="button" data-x="copy">'+esc(tr("dvj_copy"))+'</button>'
   +'<button class="btn pri sm" value="ok">'+esc(tr("dvj_saved"))+'</button></div></form>';
  document.body.appendChild(dlg);
  var inp=dlg.querySelector("input");inp.value=key;
  dlg.querySelector('[data-x="copy"]').onclick=function(){
    var done=function(){toast(tr("dvj_copied"))};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(key).then(done,function(){inp.select();try{document.execCommand("copy");done()}catch(e){}});
    else{inp.select();try{document.execCommand("copy");done()}catch(e){}}
  };
  inp.onfocus=function(){inp.select()};
  dlg.addEventListener("close",function(){inp.value="";key=null;dlg.remove();load()});
  dlg.showModal();
}
function confirmDlg(title,text,yes,cb){
  var dlg=document.createElement("dialog");dlg.className="aqd";
  dlg.innerHTML='<form method="dialog" class="aqf"><h3>'+esc(title)+'</h3><p>'+esc(text)+'</p><div class="row"><button class="btn ghost sm" value="no" formnovalidate>'+esc(tr("k_cancel")||"Batal")+'</button><button class="btn pri sm" value="ok">'+esc(yes)+'</button></div></form>';
  document.body.appendChild(dlg);
  dlg.addEventListener("close",function(){var ok=dlg.returnValue==="ok";dlg.remove();if(ok)cb()});
  dlg.showModal();
}

$("apps").onclick=function(ev){
  var b=ev.target.closest("[data-a]");if(!b||busy)return;var id=b.dataset.id;
  if(b.dataset.a==="issue"){
    busy=true;b.disabled=true;
    sb.rpc("api_key_issue",{p_app:id}).then(function(r){busy=false;
      if(r.error){b.disabled=false;return msg(r.error.message,"err")}
      msg("");
      if(!C.looksLikeKey(r.data)){load();return msg(tr("dvj_key_bad"),"err")}
      showKey(r.data);
    });
  }else if(b.dataset.a==="revoke"){
    confirmDlg(tr("dvj_revoke"),tr("dvj_revoke_sure"),tr("dvj_revoke_yes"),function(){
      busy=true;
      sb.rpc("api_key_revoke",{p_key:id}).then(function(r){busy=false;
        if(r.error)return msg(r.error.message,"err");
        toast(tr("dvj_revoked"));load()});
    });
  }
};

/* ---- form daftar aplikasi ---- */
var v=function(k){return $("d_"+k).value};
$("d_purpose").addEventListener("input",function(){$("ccPur").textContent=$("d_purpose").value.length});
$("fApp").addEventListener("submit",function(ev){
  ev.preventDefault();if(busy)return;
  var sc=[].map.call(document.querySelectorAll("#d_scopes input:checked"),function(i){return i.value});
  var r=C.validate({name:v("name"),url:v("url"),purpose:v("purpose"),cname:v("cname"),email:v("email"),chan:v("chan"),est:v("est"),scopes:sc});
  if(!r.ok){msg(tr(r.key),"err");var el=$("d_"+r.field);if(el&&el.focus)el.focus();return}
  if(!$("d_ok").checked)return msg(tr("dvj_e_consent"),"err");
  var x=r.v;busy=true;$("d_send").disabled=true;
  sb.rpc("api_app_submit",{p_name:x.name,p_url:x.url,p_purpose:x.purpose,p_contact_name:x.cname,p_contact_email:x.email,p_contact_channel:x.chan,p_est_daily:x.est,p_scopes:x.scopes})
   .then(function(res){busy=false;$("d_send").disabled=false;
     if(res.error)return msg(res.error.message,"err");
     msg("");$("fApp").reset();$("ccPur").textContent="0";$("d_email").value=(me.user.email||"");$("d_cname").value=(me.profile&&me.profile.nickname)||"";
     toast(tr("dvj_sent"));load()});
});

getMe().then(function(m){me=m;$("guest").hidden=!!m;$("wrap").hidden=!m;if(!m)return;
  $("d_email").value=m.user.email||"";$("d_cname").value=(m.profile&&m.profile.nickname)||"";
  load()});
if($("year"))$("year").textContent=new Date().getFullYear();
})();
