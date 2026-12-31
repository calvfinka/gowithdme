/* Ajukan event / open trip oleh publik. Tulis lewat RPC submit_event (status selalu pending, admin yang menyetujui). */
(function(){
var tr=window.IB_T||function(k){return k};
if(!sb){msg(!window.supabase?tr("a_lib"):!(window.IB_CONFIG&&IB_CONFIG.SUPABASE_URL)?tr("a_cfg"):tr("a_notready"),"err");return}
var kind="konser",me=null,posterUrl="",busy=false;
var CAT={konser:tr("cat_konser"),naikgunung:tr("cat_naikgunung"),pameran:tr("cat_pameran")};
var ST={draft:tr("sj_st_pending"),pending:tr("sj_st_pending"),published:tr("sj_st_published"),rejected:tr("sj_st_rejected")};
var GENRES=["Pop","Rock","Indie","EDM","Hip-hop","Dangdut","Jazz","Festival campuran","Lainnya"];
var v=function(k){return $("a_"+k).value.trim()};
function tdy(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta"}).format(new Date())}
function pageUrl(slug){return location.origin+location.pathname.replace(/[^\/]*$/,"")+"e/"+encodeURIComponent(slug)}
function dirUrl(c,slug){return location.origin+location.pathname.replace(/[^\/]*$/,"")+(c==="naikgunung"?"gunung":"event")+"?e="+encodeURIComponent(slug)}
function fdate(s){try{return new Date(s+"T00:00:00").toLocaleDateString(tr("locale"),{day:"numeric",month:"short",year:"numeric"})}catch(e){return s}}
function toast(m){var t=$("toast");t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove("on")},2600)}
function pv(u){var p=$("pv");p.style.backgroundImage=u?"url('"+u.replace(/'/g,"%27")+"')":"";p.textContent=u?"":tr("sj_drop")}

/* ---- open trip: jenis trip, paket & harga, jadwal, include/exclude (logika murni di js/ajukan-trip-core.js) ---- */
var TC=window.IB_TripCore,tripT="odt",extraDates=[],priceDirty=false;
function setType(t){tripT=t;
  [].forEach.call(document.querySelectorAll("#tripType button"),function(b){b.classList.toggle("on",b.dataset.t===t)});
  $("wDur").hidden=t!=="other";$("a_dur").required=kind==="naikgunung"&&t==="other";prev()}
function addTier(n,pr){var box=$("tiers");if(!TC||box.children.length>=TC.MAX_TIERS)return;
  var d=document.createElement("div");d.className="tier";
  d.innerHTML='<input class="tn" type="text" maxlength="60" placeholder="'+esc(tr("sj_tier_name"))+'" aria-label="'+esc(tr("sj_tier_name"))+'">'
   +'<input class="tp" type="text" inputmode="numeric" maxlength="14" placeholder="'+esc(tr("sj_tier_price"))+'" aria-label="'+esc(tr("sj_tier_price"))+'">'
   +'<button class="x" type="button" aria-label="'+esc(tr("sj_tier_del"))+'">×</button>';
  d.querySelector(".tn").value=n||"";d.querySelector(".tp").value=pr||"";box.appendChild(d);$("addTier").hidden=box.children.length>=TC.MAX_TIERS}
function getTiers(){return[].map.call(document.querySelectorAll("#tiers .tier"),function(r){return{name:r.querySelector(".tn").value,price:r.querySelector(".tp").value}})}
function autoPrice(){if(!TC||priceDirty)return;$("a_price").value=TC.priceLabel(getTiers())}
function renderDates(){$("dates").innerHTML=extraDates.map(function(d){return'<span class="chip">'+esc(TC.dateId(d))+'<button type="button" data-d="'+d+'" aria-label="'+esc(tr("sj_date_del"))+'">×</button></span>'}).join("")}
function renderChips(){var T=TC;if(!T)return;
  [["incChips","a_inc",T.INCLUDE],["excChips","a_exc",T.EXCLUDE]].forEach(function(c){var box=$(c[0]),ta=$(c[1]);
    if(!box.children.length)box.innerHTML=c[2].map(function(x,i){return'<button type="button" data-i="'+i+'">'+esc(x)+'</button>'}).join("");
    [].forEach.call(box.children,function(b){b.classList.toggle("on",T.hasLine(ta.value,c[2][+b.dataset.i]))})})}
function tripForm(){return{summary:v("desc"),type:tripT,duration:v("dur"),route:v("route"),tiers:getTiers(),start:v("start"),end:v("end"),extraDates:extraDates,
  meets:v("meets"),include:v("inc"),exclude:v("exc"),terms:v("terms"),rundown:v("rundown"),price:v("price")}}
function tripDesc(){var f=tripForm();f.dates=TC.sortDates(f.start,f.extraDates);return TC.buildDescription(f)}
function prev(){if(!TC||kind!=="naikgunung")return;var d=tripDesc();$("descPrev").textContent=d;$("ccAll").textContent=d.length+"/"+TC.MAX_DESC;
  $("ccAll").style.color=d.length>TC.MAX_DESC?"var(--err)":""}
function resetTrip(){extraDates=[];priceDirty=false;$("tiers").innerHTML="";addTier();renderDates();renderChips();setType("odt");$("descPrev").textContent=""}

function setKind(k){kind=k;
  [].forEach.call(document.querySelectorAll("#kind button"),function(b){b.classList.toggle("on",b.dataset.kind===k)});
  [].forEach.call(document.querySelectorAll("[data-for]"),function(f){f.hidden=f.dataset.for!==k});
  var trip=k==="naikgunung";
  $("lStart").textContent=trip?tr("sj_l_depart"):tr("sj_l_start");$("lEnd").textContent=trip?tr("sj_l_return"):tr("sj_l_end");
  $("lVenue").textContent=trip?tr("sj_l_meet"):tr("sj_l_venue");
  $("a_mountain").required=trip;$("a_quota").required=trip;$("a_dur").required=trip&&tripT==="other";prev()}

function fillSelects(){
  $("a_genre").innerHTML='<option value="">'+tr("sj_pick")+'</option>'+GENRES.map(function(g){return'<option>'+esc(g)+'</option>'}).join("");
  $("a_dif").innerHTML='<option value="">'+tr("sj_pick")+'</option>'+["pemula","menengah","sulit"].map(function(d){return'<option value="'+d+'">'+esc(tr("dif_"+d))+'</option>'}).join("");
  loadCities($("a_city"),true);
  $("a_start").min=tdy();$("a_end").min=tdy();if($("a_xdate"))$("a_xdate").min=tdy();
  if(TC){addTier();renderChips()}
  if(window.IB_MountainBind)IB_MountainBind($("a_mountain"),$("a_alt"));
  if($("a_promo")&&window.IB_MonetizeCore){
    var tierOrder=["free","city_spotlight","national_portal"].filter(function(id){return!!IB_MonetizeCore.PROMO_TIERS[id]});
    var tierLbl={free:tr("promo_tier_free"),city_spotlight:tr("promo_tier_city"),national_portal:tr("promo_tier_nat")};
    $("a_promo").innerHTML=tierOrder.map(function(id){
      var t=IB_MonetizeCore.PROMO_TIERS[id];
      var p=t.pricePerWeekIdr?(" · Rp"+t.pricePerWeekIdr.toLocaleString(tr("numloc"))+"/mg"):(window.IB_LANG==="en"?" · Free":" · Gratis");
      return'<option value="'+id+'">'+esc(tierLbl[id]||id)+p+'</option>';
    }).join("");
    function updEst(){
      var selCity=$("a_city")&&$("a_city").selectedOptions&&$("a_city").selectedOptions[0]?$("a_city").selectedOptions[0].textContent:"Bandung";
      var est=IB_MonetizeCore.estimatePromoCampaign({tierId:$("a_promo").value,weeks:1,city:selCity});
      $("aPromoEst").textContent=tr("sb_promo_est",{imp:est.estImpressions.toLocaleString(tr("numloc")),clk:est.estClicks.toLocaleString(tr("numloc"))});
    }
    $("a_promo").onchange=updEst;$("a_city").onchange=updEst;updEst();
  }
}

/* ---- poster ---- */
function shrink(f){return new Promise(function(res){if(f.size<250*1024)return res(f);var i=new Image();i.onload=function(){var s=Math.min(1,1280/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=i.width*s;c.height=i.height*s;c.getContext("2d").drawImage(i,0,0,c.width,c.height);c.toBlob(function(b){res(b&&b.size<f.size?new File([b],f.name.replace(/\.\w+$/,"")+".jpg",{type:"image/jpeg"}):f)},"image/jpeg",.85)};i.onerror=function(){res(f)};i.src=URL.createObjectURL(f)})}
function up(f){if(!f)return;if(!/^image\/(jpeg|png|webp)$/.test(f.type))return msg(tr("sj_poster_type"),"err");
  msg(tr("sj_uploading"));
  shrink(f).then(function(g){if(g.size>2*1024*1024)return msg(tr("sj_poster_big"),"err");
    var path=me.user.id+"/"+Date.now()+"-"+g.name.replace(/[^a-zA-Z0-9.]+/g,"-");
    sb.storage.from("posters").upload(path,g,{contentType:g.type,cacheControl:"31536000"}).then(function(r){if(r.error)return msg(r.error.message,"err");
      posterUrl=sb.storage.from("posters").getPublicUrl(path).data.publicUrl;pv(posterUrl);msg(tr("sj_uploaded"),"ok")})})}
$("a_file").onchange=function(){up(this.files[0])};
var dz=$("pv");["dragenter","dragover"].forEach(function(n){dz.addEventListener(n,function(e){e.preventDefault();dz.classList.add("over")})});
["dragleave","drop"].forEach(function(n){dz.addEventListener(n,function(e){e.preventDefault();dz.classList.remove("over")})});
dz.addEventListener("drop",function(e){up(e.dataTransfer.files[0])});

/* ---- kirim ---- */
$("kind").onclick=function(ev){var b=ev.target.closest("button");if(b)setKind(b.dataset.kind)};
$("a_desc").oninput=function(){$("ccDesc").textContent=this.value.length};
$("fSub").addEventListener("keydown",function(ev){if(ev.key==="Enter"&&ev.target.tagName==="INPUT")ev.preventDefault()});
$("fSub").onsubmit=function(ev){ev.preventDefault();if(busy)return;
  if(!$("a_ok").checked)return msg(tr("sj_consent"),"err");
  if(v("end")&&v("end")<v("start"))return msg(tr("sj_end_before"),"err");
  var p={category:kind,title:v("title"),city_id:v("city"),price_label:v("price"),event_date:v("start"),end_date:v("end"),venue:v("venue"),description:v("desc"),
    ticket_url:v("ticket"),source_ig:v("ig"),poster_url:posterUrl};
  if(kind==="konser"){p.genre=v("genre");p.lineup=v("lineup")}
  if(kind==="naikgunung"){p.mountain=v("mountain");p.altitude_mdpl=v("alt");p.difficulty=v("dif");p.duration=v("dur");p.quota=v("quota");p.organizer=v("org");p.contact_wa=v("wa");
    if(TC){
      var bad=TC.problems(tripForm(),tdy());if(bad)return msg(tr("sj_p_"+bad),"err");
      var sp=TC.span(tripForm(),tdy());
      p.event_date=sp.start;p.end_date=sp.end;
      p.duration=tripT==="other"?v("dur"):TC.TYPES[tripT].dur;
      if(!p.price_label)p.price_label=TC.priceLabel(getTiers());
      p.description=tripDesc();
      p.rundown=TC.cleanRundown(v("rundown")).text;
    }
  }
  /* penanda promo ditambahkan setelah deskripsi trip tersusun */
  if($("a_promo")&&$("a_promo").value&&$("a_promo").value!=="free"){
    var selCity2=$("a_city")&&$("a_city").selectedOptions&&$("a_city").selectedOptions[0]?$("a_city").selectedOptions[0].textContent:"IDN";
    var code2=window.IB_MonetizeCore?IB_MonetizeCore.buildPromoOrderCode(selCity2,$("a_promo").value):"GWM-PROMO";
    p.description=(p.description?p.description+"\n\n":"")+"[PROMO TIER: "+$("a_promo").value+" · REF "+code2+"]";
  }
  if(window.IB_WordFilter){
    var wf=IB_WordFilter.enforce([p.title,p.venue,p.description,p.lineup,p.mountain,p.organizer,p.rundown],{userId:me&&me.user&&me.user.id,userLabel:(me&&me.profile&&me.profile.nickname)||(me&&me.user&&me.user.email)||"Pengaju",context:"event_submit"});
    if(!wf.ok)return msg(wf.message,"err");
  }
  busy=true;$("a_send").disabled=true;msg(tr("sj_sending"));
  sb.rpc("submit_event",{p:p}).then(function(r){busy=false;$("a_send").disabled=false;
    if(r.error)return msg(window.IB_ErrText?IB_ErrText(r.error):r.error.message,"err");
    $("fSub").reset();posterUrl="";pv("");$("ccDesc").textContent="0";if(TC)resetTrip();setKind("konser");
    msg(tr("sj_submit_ok"),"ok");scrollTo({top:0,behavior:"smooth"});loadMine()})};

/* ---- pengajuan saya ---- */
function itemHtml(s){var e=s.events;if(!e)return"";var bad=e.status==="rejected",ok=e.status==="published";
  return'<div class="it"><div class="th"></div><div class="ib"><b>'+esc(e.title)+'</b>'
   +'<div class="meta">'+esc(CAT[e.category]||e.category)+' · '+esc(e.cities&&e.cities.name||"")+' · '+esc(fdate(e.event_date))+' <span class="badge '+(ok?"pub":"")+'">'+esc(ST[e.status]||e.status)+'</span></div>'
   +(bad?'<div class="meta" style="color:var(--err)">'+esc(tr("sj_reason"))+': '+esc(s.reject_reason||"-")+'</div>':'')
   +(ok?rsvpHtml(e):'')
   +'<div class="row" style="margin-top:6px">'
   +(ok?'<a class="btn ghost sm" href="'+esc(dirUrl(e.category,e.slug))+'">'+esc(tr("sj_view"))+'</a><button class="btn ghost sm" type="button" data-a="share" data-id="'+e.id+'">'+esc(tr("sj_rsvp_share"))+'</button>':'')
   +(bad?'<button class="btn ghost sm" type="button" data-a="reuse" data-id="'+e.id+'">'+esc(tr("sj_reuse"))+'</button>':'')
   +(ok?'':'<button class="btn ghost sm" type="button" data-a="del" data-id="'+e.id+'">'+esc(tr("sj_withdraw"))+'</button>')
   +'</div></div></div>'}
var mine=[],stats={};
function rsvpHtml(e){var s=stats[e.id];if(!s)return"";
  var h='<div class="meta rsvp-n"><b>'+esc(s.total?tr("sj_rsvp_n",{n:s.total}):tr("sj_rsvp_0"))+'</b></div>';
  (s.cities||[]).forEach(function(c){var p=s.total?Math.round(c.jumlah/s.total*100):0;
    h+='<div class="meta" style="display:flex;justify-content:space-between;gap:8px"><span>'+esc(c.kota==="Lainnya"?tr("sj_rsvp_other"):c.kota)+'</span><span>'+(+c.jumlah)+'</span></div>'
      +'<div style="height:6px;border-radius:4px;background:#1D9E75;width:'+p+'%"></div>'});
  return h+'<div class="meta">'+esc(tr("sj_rsvp_wait"))+'</div>'}
function loadMine(){return sb.from("event_submissions").select("reject_reason,created_at,events(id,title,slug,category,event_date,status,cities(name))").eq("user_id",me.user.id).order("created_at",{ascending:false}).then(function(r){
  mine=r.data||[];
  return sb.rpc("my_event_rsvp_stats").then(function(x){stats={};((x&&!x.error&&x.data)||[]).forEach(function(s){stats[s.event_id]=s});drawMine()},function(){stats={};drawMine()})})}
function drawMine(){$("mine").innerHTML=mine.length?mine.map(itemHtml).join(""):'<div class="empty">'+esc(tr("sj_none"))+'</div>'}
$("mine").onclick=function(ev){var b=ev.target.closest("[data-a]");if(!b)return;var id=b.dataset.id,s=mine.filter(function(x){return x.events&&x.events.id===id})[0];if(!s)return;
  if(b.dataset.a==="share"&&window.IB_Share){var e=s.events;return IB_Share.open({title:e.title,text:tr("share_text2",{t:e.title}),url:pageUrl(e.slug)})}
  if(b.dataset.a==="del"){
    var dlg=document.createElement("dialog");dlg.className="aqd";
    dlg.innerHTML='<form method="dialog" class="aqf"><h3>'+esc(tr("sj_withdraw"))+'</h3><p>'+esc(tr("sj_sure"))+'</p><div class="row"><button class="btn ghost sm" value="no" formnovalidate>'+esc(tr("k_cancel")||"Batal")+'</button><button class="btn pri sm" value="ok">'+esc(tr("k_yes")||"Ya")+'</button></div></form>';
    document.body.appendChild(dlg);
    dlg.addEventListener("close",function(){var ok=dlg.returnValue==="ok";dlg.remove();if(!ok)return;sb.rpc("withdraw_event",{p_id:id}).then(function(r){if(r.error)return msg(r.error.message,"err");toast(tr("sj_withdrawn"));loadMine()})});
    dlg.showModal();
    return;
  }
  if(b.dataset.a==="reuse")sb.from("events").select("*").eq("id",id).single().then(function(r){var e=r.data;if(!e)return;
    setKind(e.category);var m={title:"title",city_id:"city",price_label:"price",event_date:"start",end_date:"end",venue:"venue",genre:"genre",lineup:"lineup",mountain:"mountain",altitude_mdpl:"alt",difficulty:"dif",duration:"dur",quota:"quota",organizer:"org",description:"desc",ticket_url:"ticket"};
    Object.keys(m).forEach(function(k){$("a_"+m[k]).value=e[k]==null?"":e[k]});
    if(TC&&e.category==="naikgunung"){var tt="other";Object.keys(TC.TYPES).forEach(function(k){if(k!=="other"&&TC.TYPES[k].dur===e.duration)tt=k});setType(tt);priceDirty=!!e.price_label}
    $("a_ig").value=e.source_ig?"@"+e.source_ig:"";$("a_wa").value=e.contact_wa?"0"+String(e.contact_wa).slice(2):"";
    if(e.event_date<tdy())$("a_start").value="";if(e.end_date&&e.end_date<tdy())$("a_end").value="";
    posterUrl=e.poster_url||"";pv(posterUrl);$("ccDesc").textContent=$("a_desc").value.length;scrollTo({top:0,behavior:"smooth"});msg(tr("sj_reused"),"ok")})};

if(TC){
  $("tripType").onclick=function(ev){var b=ev.target.closest("button");if(b)setType(b.dataset.t)};
  $("addTier").onclick=function(){addTier();var r=$("tiers").lastChild;if(r)r.querySelector(".tn").focus()};
  $("tiers").addEventListener("input",function(ev){if(ev.target.classList.contains("tp"))ev.target.value=ev.target.value.replace(/[^\d.,rpRPkKbBjJtTuUaA ]/g,"");autoPrice();prev()});
  $("tiers").onclick=function(ev){var b=ev.target.closest(".x");if(!b)return;var box=$("tiers");
    if(box.children.length>1)box.removeChild(b.parentNode);else{b.parentNode.querySelector(".tn").value="";b.parentNode.querySelector(".tp").value=""}
    $("addTier").hidden=false;autoPrice();prev()};
  $("a_price").addEventListener("input",function(){priceDirty=!!this.value.trim();if(!priceDirty)autoPrice();prev()});
  $("addDate").onclick=function(){var d=$("a_xdate").value;if(!d)return toast(tr("sj_date_pick"));
    if(d===v("start")||extraDates.indexOf(d)>=0)return toast(tr("sj_date_dup"));
    if(extraDates.length>=TC.MAX_DATES-1)return toast(tr("sj_date_max"));
    extraDates.push(d);extraDates.sort();$("a_xdate").value="";renderDates();prev()};
  $("dates").onclick=function(ev){var b=ev.target.closest("button[data-d]");if(!b)return;extraDates=extraDates.filter(function(x){return x!==b.dataset.d});renderDates();prev()};
  [["incChips","a_inc",TC.INCLUDE],["excChips","a_exc",TC.EXCLUDE]].forEach(function(c){
    $(c[0]).onclick=function(ev){var b=ev.target.closest("button[data-i]");if(!b)return;var ta=$(c[1]);ta.value=TC.toggleLine(ta.value,c[2][+b.dataset.i]);renderChips();prev()}});
  ["a_inc","a_exc"].forEach(function(id){$(id).addEventListener("input",renderChips)});
  $("fSub").addEventListener("input",prev);$("fSub").addEventListener("change",prev);
}
if($("year"))$("year").textContent=new Date().getFullYear();
/* ---- saran otomatis dari event yang sudah ada: lokasi/basecamp (didahulukan yang sekota), penyelenggara, line-up ---- */
var EV=[];
function cityName(){var s=$("a_city");return s&&s.value&&s.selectedOptions&&s.selectedOptions[0]?s.selectedOptions[0].textContent:""}
function sugg(){
  var SC=window.IB_SuggestCore,SG=window.IB_Suggest;if(!SC||!SG||!window.IB_loadEvents)return;
  IB_loadEvents().then(function(r){EV=r||[]}).catch(function(){});
  SG.bind($("a_venue"),{city:cityName,items:function(){return SC.collect(EV,function(e){return e.venue},function(e){return(e.category==="naikgunung")===(kind==="naikgunung")},function(e){return e.city})}});
  SG.bind($("a_org"),{items:function(){return SC.collect(EV,function(e){return e.organizer})}});
  SG.bind($("a_lineup"),{multi:true,min:1,items:function(){var F=window.IB_Facets;return SC.collect(EV,function(e){return F?F.artists(e).map(function(a){return a.label}):[]},function(e){return!!e.lineup})}});
}
getMe().then(function(m){me=m;$("guest").hidden=!!m;$("wrap").hidden=!m;if(!m)return;fillSelects();setKind("konser");loadMine();sugg()});
})();
