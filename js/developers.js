/* Dasbor developer API GoWithDME: daftar aplikasi, terbitkan/cabut kunci. Tulis hanya lewat RPC (api_app_submit, api_key_issue, api_key_revoke);
   baca aplikasi dan kunci milik sendiri lewat RLS. Kunci polos hanya tampil sekali di dialog dan tidak pernah disimpan di halaman/storage. */
(function(){
var tr=window.IB_T||function(k){return k};
var C=window.IB_DevCore;
if(!window.sb||!C){msg(!window.supabase?tr("a_lib"):!(window.IB_CONFIG&&IB_CONFIG.SUPABASE_URL)?tr("a_cfg"):tr("a_notready"),"err");return}
var canName=false,me=null,apps=[],keys={},usage=null,usageState="load",busy=false;
function toast(m){var t=$("toast");t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove("on")},2600)}
function fdate(s){try{return new Date(s).toLocaleDateString(tr("locale"),{day:"numeric",month:"short",year:"numeric"})}catch(e){return s||""}}
function num(n){return n==null?"-":Number(n).toLocaleString(tr("numloc"))}
var ST={pending:tr("dvj_st_pending"),approved:tr("dvj_st_approved"),rejected:tr("dvj_st_rejected"),suspended:tr("dvj_st_suspended")};
var KS={active:tr("dvj_k_active"),revoked:tr("dvj_k_revoked"),expired:tr("dvj_k_expired")};

var SN={"events:read":tr("dvj_sn_events"),"mountains:read":tr("dvj_sn_mtn"),"artists:read":tr("dvj_sn_art")};
function live(k){return C.keyState(k)==="active"}
function keyHtml(k){
  var st=C.keyState(k);
  return'<div class="dv-key"><div>'+(k.name?'<div class="dv-kname">'+esc(k.name)+'</div><code class="dv-small">':'<code>')+esc(C.prefixLabel(k.key_prefix))+'</code>'
   +' <span class="badge '+(st==="active"?"pub":"")+'">'+esc(KS[st])+'</span>'
   +'<div class="meta">'+esc(tr("dvj_k_created"))+' '+esc(fdate(k.created_at))
   +' · '+esc(k.expires_at?tr("dvj_k_exp")+" "+fdate(k.expires_at):tr("dvj_k_noexp"))
   +' · '+esc(k.last_used_at?tr("dvj_k_used")+" "+fdate(k.last_used_at):tr("dvj_k_unused"))+'</div></div>'
   +(canName?'<button class="btn ghost sm" type="button" data-a="rename" data-id="'+esc(k.id)+'">'+esc(tr(k.name?"dvj_rename":"dvj_name_add"))+'</button>':'')
   +(st==="active"?'<button class="btn ghost sm" type="button" data-a="revoke" data-id="'+esc(k.id)+'">'+esc(tr("dvj_revoke"))+'</button>':'')+chartHtml(k)+'</div>';
}
function fday(d){try{return new Date(d+"T00:00:00Z").toLocaleDateString(tr("locale"),{day:"numeric",month:"numeric",timeZone:"UTC"})}catch(e){return d.slice(5)}}
function chartHtml(k){
  if(usageState!=="ok")return"";
  var u=C.usageView(usage,k.id);
  if(!u||(C.keyState(k)!=="active"&&!u.week))return"";
  if(!u.week)return'<div class="dv-use meta">'+esc(tr("dvj_u_none"))+'</div>';
  var label=tr("dvj_u_today")+": "+num(u.today)+" · "+tr("dvj_u_week")+": "+num(u.week);
  return'<div class="dv-use"><div class="meta">'+esc(label)+'</div><div class="dv-bars" role="img" aria-label="'
   +esc(u.days.map(function(d){return fday(d.date)+" = "+num(d.n)}).join(", "))+'">'
   +u.days.map(function(d){return'<div class="dv-bar"><span>'+esc(num(d.n))+'</span><i><b style="height:'+(u.max?Math.round(d.n/u.max*100):0)+'%"></b></i><span>'+esc(fday(d.date))+'</span></div>'}).join("")
   +'</div></div>';
}
function quotaHtml(){
  if(!apps.some(function(a){return a.status==="approved"}))return"";
  if(usageState==="err")return'<p class="meta">'+esc(tr("dvj_u_na"))+'</p>';
  var q=usageState==="ok"&&usage&&usage.quota;
  if(!q)return"";
  return'<div class="dv-app"><b>'+esc(tr("dvj_u_left",{r:num(q.remaining),l:num(q.limit)}))+'</b><div class="meta">'+esc(tr("dvj_u_shared"))+'</div></div>';
}
function loadUsage(){
  if(!apps.some(function(a){return a.status==="approved"}))return;
  return sb.rpc("api_usage_mine").then(function(r){
    if(r.error||!r.data){usageState="err";usage=null}else{usageState="ok";usage=r.data}
    render();
  },function(){usageState="err";render()});
}
function appHtml(a){
  var ks=keys[a.id]||[],ok=a.status==="approved",bad=a.status==="rejected"||a.status==="suspended";
  return'<div class="dv-app"><h3>'+esc(a.name)+'</h3>'
   +'<div class="meta"><span class="badge '+(ok?"pub":"")+'">'+esc(ST[a.status]||a.status)+'</span> · '+esc(fdate(a.created_at))
   +(a.site_url?' · '+esc(a.site_url):'')+'</div>'
   +'<div class="meta">'+esc(tr("dvj_scopes"))+': '+esc((ok?a.scopes:a.scopes_wanted||[]).map(function(s){return SN[s]||s}).join(", ")||"-")+'</div>'
   +(ok?'<div class="meta">'+esc(tr("dvj_limits",{m:num(a.rate_per_min),d:num(a.daily_quota)}))+'</div>':'')
   +(a.status==="pending"?'<div class="meta">'+esc(tr("dvj_wait"))+'</div>':'')
   +(bad?'<div class="meta" style="color:var(--err)">'+esc(tr("dvj_reason"))+': '+esc(a.review_note||"-")+'</div>':'')
   +(ok?ks.filter(live).map(keyHtml).join("")
     +(ks.length>ks.filter(live).length?'<details class="dv-old"><summary>'+esc(tr("dvj_old",{n:num(ks.length-ks.filter(live).length)}))+'</summary>'+ks.filter(function(k){return!live(k)}).map(keyHtml).join("")+'</details>':'')
     +'<div style="margin-top:8px"><button class="btn sm" type="button" data-a="issue" data-id="'+esc(a.id)+'"'+(C.canIssue(a,ks)?"":' disabled aria-describedby="why_'+esc(a.id)+'"')+'>'+esc(tr("dvj_issue"))+'</button>'
     +(C.canIssue(a,ks)?'':'<div class="meta" style="margin-top:6px" id="why_'+esc(a.id)+'">'+esc(tr("dvj_max_keys"))+'</div>')+'</div>':'')
   +'</div>';
}
function render(){$("apps").innerHTML=quotaHtml()+(apps.length?apps.map(appHtml).join(""):'<div class="empty">'+esc(tr("dvj_none"))+'</div>')}
function load(){
  return sb.from("api_apps").select("id,name,site_url,status,scopes,scopes_wanted,rate_per_min,daily_quota,review_note,created_at").eq("owner_id",me.user.id).order("created_at",{ascending:false})
   .then(function(r){
     if(r.error){msg(r.error.message,"err");return}
     apps=r.data||[];keys={};
     if(!picked){picked=true;if(!apps.length)showTab("new")}
     var ids=apps.filter(function(a){return a.status==="approved"}).map(function(a){return a.id});
     if(!ids.length){render();return}
     var get=function(extra){return sb.from("api_keys").select("id,app_id,key_prefix,created_at,expires_at,revoked_at,last_used_at"+extra).in("app_id",ids).order("created_at",{ascending:false})};
     // kolom name baru ada setelah supabase/api_key_name.sql dipasang; tanpa itu daftar tetap tampil, tanpa fitur nama
     return get(",name").then(function(k){canName=!k.error;return k.error?get(""):k})
      .then(function(k){if(k.error)msg(k.error.message,"err");(k.data||[]).forEach(function(x){(keys[x.app_id]=keys[x.app_id]||[]).push(x)});render();return loadUsage()});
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

function renameDlg(id){
  var k=null;Object.keys(keys).forEach(function(a){keys[a].forEach(function(x){if(x.id===id)k=x})});if(!k)return;
  var dlg=document.createElement("dialog");dlg.className="aqd";
  dlg.innerHTML='<form method="dialog" class="aqf"><h3>'+esc(tr("dvj_name_h"))+'</h3><p>'+esc(tr("dvj_name_p"))+'</p>'
   +'<input class="dv-keybox" type="text" maxlength="40" autocomplete="off" aria-label="'+esc(tr("dvj_name_h"))+'">'
   +'<div class="row" style="margin-top:10px"><button class="btn ghost sm" value="no" formnovalidate>'+esc(tr("k_cancel")||"Batal")+'</button><button class="btn pri sm" value="ok">'+esc(tr("dvj_name_save"))+'</button></div></form>';
  document.body.appendChild(dlg);
  var inp=dlg.querySelector("input");inp.value=k.name||"";
  dlg.addEventListener("close",function(){
    var ok=dlg.returnValue==="ok",name=inp.value.trim();dlg.remove();if(!ok)return;
    busy=true;
    sb.rpc("api_key_rename",{p_key:id,p_name:name}).then(function(r){busy=false;
      if(r.error||!r.data)return msg(r.error?r.error.message:tr("dvj_name_fail"),"err");
      msg("");toast(tr("dvj_name_saved"));load()});
  });
  dlg.showModal();inp.focus();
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
  }else if(b.dataset.a==="rename"){
    renameDlg(id);
  }else if(b.dataset.a==="revoke"){
    confirmDlg(tr("dvj_revoke"),tr("dvj_revoke_sure"),tr("dvj_revoke_yes"),function(){
      busy=true;
      sb.rpc("api_key_revoke",{p_key:id}).then(function(r){busy=false;
        if(r.error)return msg(r.error.message,"err");
        toast(tr("dvj_revoked"));load()});
    });
  }
};

/* ---- contoh kode ---- */
var BASE=String(IB_CONFIG.SUPABASE_URL).replace(/\/+$/,"")+"/functions/v1/api",exLang="curl";
function copyText(text,done){
  var fallback=function(){var t=document.createElement("textarea");t.value=text;document.body.appendChild(t);t.select();try{if(document.execCommand("copy"))done()}catch(e){}t.remove()};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,fallback);else fallback();
}
var exEp="/ping";
function press(id,attr,val){[].forEach.call(document.querySelectorAll("#"+id+" [data-"+attr+"]"),function(b){b.setAttribute("aria-pressed",String(b.dataset[attr]===val))})}
function renderExamples(){
  $("dvCode").innerHTML=(exEp==="/artists/top"?'<div class="dv-out" style="margin:0 0 10px">'+esc(tr("dvj_art_note"))+'</div>':'')+'<div class="dv-ex"><div class="dv-exh"><code>'+esc(exEp)+'</code><button class="btn ghost sm" type="button" data-copy="1">'+esc(tr("dvj_copy"))+'</button></div><pre><code>'+esc(C.example(exLang,BASE,exEp))+'</code></pre></div>'
   +'<div class="dv-ex"><div class="dv-exh"><b>'+esc(tr("dvj_resp"))+'</b><button class="btn ghost sm" type="button" data-copy="resp">'+esc(tr("dvj_copy"))+'</button></div><pre class="dv-resp"><code>'+esc(C.sample(exEp))+'</code></pre></div>';
  press("dvTabs","lang",exLang);press("dvEps","ep",exEp);
}
$("dvTabs").onclick=function(ev){var b=ev.target.closest("[data-lang]");if(b){exLang=b.dataset.lang;renderExamples()}};
$("dvEps").onclick=function(ev){var b=ev.target.closest("[data-ep]");if(b){exEp=b.dataset.ep;renderExamples()}};
$("dvCode").onclick=function(ev){var b=ev.target.closest("[data-copy]");if(b)copyText(b.dataset.copy==="resp"?C.sample(exEp):C.example(exLang,BASE,exEp),function(){toast(tr("dvj_ex_copied"))})};
renderExamples();

/* ---- tab halaman ---- */
var picked=false;
function showTab(t){["keys","use","new"].forEach(function(x){$("tab_"+x).hidden=x!==t});press("dvNav","tab",t)}
$("dvNav").onclick=function(ev){var b=ev.target.closest("[data-tab]");if(b){picked=true;msg("");showTab(b.dataset.tab)}};

/* ---- form daftar: tiga langkah ---- */
var step=1,STEP={name:1,url:1,purpose:1,scopes:2,est:2,cname:3,email:3,chan:3};
function showStep(n){
  step=n;
  [].forEach.call(document.querySelectorAll("#fApp [data-step]"),function(f){f.hidden=+f.dataset.step!==n});
  $("d_back").hidden=n===1;$("d_next").hidden=n===3;$("d_send").hidden=n!==3;
  $("dvStepNo").textContent=tr("dvj_step",{n:n});
}
function formData(){
  var sc=[].map.call(document.querySelectorAll("#d_scopes input:checked"),function(i){return i.value});
  return C.validate({name:$("d_name").value,url:$("d_url").value,purpose:$("d_purpose").value,cname:$("d_cname").value,email:$("d_email").value,chan:$("d_chan").value,est:$("d_est").value,scopes:sc});
}
function invalid(r){showStep(STEP[r.field]);msg(tr(r.key),"err");var el=$("d_"+r.field);if(el&&el.focus)el.focus({preventScroll:true});$("msg").scrollIntoView({block:"center"})}
function next(){var r=formData();if(!r.ok&&STEP[r.field]<=step)return invalid(r);msg("");showStep(step+1)}
$("d_next").onclick=next;
$("d_back").onclick=function(){msg("");showStep(step-1)};
showStep(1);

/* ---- coba API: hanya GET /ping ke endpoint resmi. Kunci hanya ada di kolom input, tidak disimpan. ---- */
var tryKey=$("d_try"),tryOut=$("dvTryOut"),trying=false;
function tryShow(lines,bad){
  tryOut.hidden=false;tryOut.className="dv-out"+(bad?" bad":"");
  tryOut.innerHTML=lines.map(function(l){return'<div>'+esc(l)+'</div>'}).join("");
}
function tryPing(){
  if(trying)return;
  var key=tryKey.value.trim();
  if(!C.looksLikeKey(key))return tryShow([tr("dvj_try_format")],true);
  trying=true;$("dvTryBtn").disabled=true;tryShow([tr("dvj_try_wait")]);
  fetch(BASE+"/ping",{headers:{Authorization:"Bearer "+key},cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"})
   .then(function(res){
     return res.json().catch(function(){return null}).then(function(body){
       var v=C.pingView(res.status,body,res.headers.get("X-RateLimit-Remaining"));
       var lines=[tr("dvj_try_status")+": "+v.status+(v.ok?" OK":"")];
       if(v.daily!=null)lines.push(tr("dvj_try_daily")+": "+num(v.daily));
       if(v.minute!=null)lines.push(tr("dvj_try_minute")+": "+num(v.minute));
       if(!v.ok){lines.push("reason: "+(v.reason||"-"));if(v.message)lines.push(v.message)}
       tryShow(lines,!v.ok);
     });
   },function(){tryShow([tr("dvj_try_net")],true)})
   .then(function(){key=null;trying=false;$("dvTryBtn").disabled=false;if(me)loadUsage()});
}
$("dvTryBtn").onclick=tryPing;
tryKey.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();tryPing()}});
window.addEventListener("pagehide",function(){tryKey.value="";tryOut.textContent="";tryOut.hidden=true});

/* ---- form daftar aplikasi ---- */
$("d_purpose").addEventListener("input",function(){$("ccPur").textContent=$("d_purpose").value.length});
$("fApp").addEventListener("submit",function(ev){
  ev.preventDefault();if(busy)return;
  if(step<3)return next();  // tombol Enter di keyboard HP
  var r=formData();
  if(!r.ok)return invalid(r);
  if(!$("d_ok").checked)return msg(tr("dvj_e_consent"),"err");
  var x=r.v;busy=true;$("d_send").disabled=true;
  sb.rpc("api_app_submit",{p_name:x.name,p_url:x.url,p_purpose:x.purpose,p_contact_name:x.cname,p_contact_email:x.email,p_contact_channel:x.chan,p_est_daily:x.est,p_scopes:x.scopes})
   .then(function(res){busy=false;$("d_send").disabled=false;
     if(res.error)return msg(res.error.message,"err");
     msg("");$("fApp").reset();$("ccPur").textContent="0";$("d_email").value=(me.user.email||"");$("d_cname").value=(me.profile&&me.profile.nickname)||"";
     toast(tr("dvj_sent"));showStep(1);showTab("keys");load()});
});

getMe().then(function(m){me=m;$("guest").hidden=!!m;$("wrap").hidden=!m;if(!m)return;
  $("d_email").value=m.user.email||"";$("d_cname").value=(m.profile&&m.profile.nickname)||"";
  load()});
if($("year"))$("year").textContent=new Date().getFullYear();
})();
