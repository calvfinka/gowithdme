/* Kartu "Yang Baru Di Daerah Kamu" di beranda. Muncul sekali saat pengunjung kembali setelah lama tidak membuka situs (24 jam; bisa
   dipaksa dengan ?terbaru=1). Isi 100% dari data asli: event terbit (IB_Api), jumlah dilihat (fungsi SQL event_populer), template aktif.
   Kota hanya dari pilihan pengguna (gwm_loc / gwm_tcity), tidak pernah GPS. Tanpa cookie; hanya mencatat waktu kunjungan di perangkat ini.
   Logika pemilihan ada di js/terbaru-core.js (diuji). Tampilan: css/terbaru.css. Teks: tb_* di tools/strings.py. */
(function(){
"use strict";
var d=document,W=window,K=W.IB_TerbaruCore,C=W.IB_CONFIG||{},tr=W.IB_T||function(k){return k};
if(!K||W.IB_MODE!=="home")return;
var LAST="gwm_tb_last",dlg=null,settled=false,NF=new Intl.NumberFormat(tr("numloc"));
function ls(k){try{return localStorage.getItem(k)}catch(e){return null}}
function put(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function today(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta"}).format(new Date())}
function touch(){if(settled)put(LAST,String(Date.now()))}

/* ---------- ikon ---------- */
var IC={
spark:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
x:'<path d="M18 6 6 18M6 6l12 12"/>',
pin:'<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
flame:'<path d="M12 22c4 0 7-2.8 7-7 0-3-1.6-5-3.3-6.9C14.6 6.9 13.7 5 13.5 2c-3.4 2.1-6 5.6-6 10 0 1.2.3 2.1.9 3-.7-.2-1.5-.8-1.9-1.8C5.5 13 5 14 5 15c0 4.2 3 7 7 7z"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
cal:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/>',
bag:'<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
go:'<path d="m9 6 6 6-6 6"/>'};
function svg(k,c){return'<svg class="'+(c||"tb-i")+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(IC[k]||"")+"</svg>"}

/* ---------- data asli dari server ---------- */
function timeout(p,ms){return Promise.race([Promise.resolve(p),new Promise(function(r){setTimeout(function(){r(null)},ms||6000)})])}
function hdr(){return{apikey:C.SUPABASE_ANON_KEY,Authorization:"Bearer "+C.SUPABASE_ANON_KEY}}
function can(){return !!(C.SUPABASE_URL&&C.SUPABASE_ANON_KEY&&W.fetch)}
/* Jumlah orang unik yang membuka rincian event 14 hari terakhir. Gagal / SQL belum dipasang -> null (bagian "ramai" disembunyikan, tidak ditebak). */
function loadHot(){
  if(!can())return Promise.resolve(null);
  var h=hdr();h["Content-Type"]="application/json";
  return timeout(fetch(C.SUPABASE_URL+"/rest/v1/rpc/event_populer",{method:"POST",headers:h,body:JSON.stringify({p_days:14,p_limit:20})})
    .then(function(r){return r.ok?r.json():null}).then(function(j){return Array.isArray(j)?j:null},function(){return null}));
}
function loadTpl(){
  if(!can())return Promise.resolve([]);
  return timeout(fetch(C.SUPABASE_URL+"/rest/v1/tpl_products?select=slug,name,tagline,image_url,created_at,is_active&is_active=eq.true&order=created_at.desc&limit=6",{headers:hdr()})
    .then(function(r){return r.ok?r.json():[]}).then(function(j){return Array.isArray(j)?j:[]},function(){return[]})).then(function(x){return x||[]});
}

/* ---------- tampilan ---------- */
function when(A,base,now){
  var S=W.IB_SinceCore,w=S&&base?S.whenLabel(base,now):null;
  if(!w)return"";
  return w.k==="today"?tr("sn_today"):w.k==="yesterday"?tr("sn_yest"):tr("sn_days",{n:w.n});
}
function poster(A,e){
  var st=A.posterStyle(e);
  return'<a class="tb-po" href="'+esc(K.eventHref(e))+'" tabindex="-1" aria-hidden="true" style="'+st+'">'+(e.poster_url?'<img src="'+esc(A.purl(e.poster_url))+'" alt="" loading="lazy" decoding="async" onerror="this.remove()">':"")+"</a>";
}
function meta(A,e){
  var loc=e.venue||e.city||"";
  if(e.venue&&e.city&&e.venue!==e.city)loc=e.venue+", "+e.city;
  return A.rng(e)+(loc?" · "+loc:"");
}
function item(A,e,i,hue,tags){
  var title=A.ttl(e),href=K.eventHref(e);
  return'<li class="tb-it" style="--h:'+hue+";--i:"+i+'">'+poster(A,e)
    +'<div class="tb-tx"><a class="tb-t" href="'+esc(href)+'">'+esc(title)+'</a><span class="tb-m">'+esc(meta(A,e))+"</span>"+(tags?'<span class="tb-tags">'+tags+"</span>":"")+"</div>"
    +'<a class="tb-btn tb-go" href="'+esc(href)+'" aria-label="'+esc(tr("tb_view")+": "+title)+'">'+esc(tr("tb_view"))+svg("go")+"</a></li>";
}
function tag(t){return'<em class="tb-tag">'+esc(t)+"</em>"}
function endTag(n){var k=K.leftKey(n);return tag(k.k==="today"?tr("tb_end_today"):k.k==="tomorrow"?tr("tb_end_tm"):tr("tb_end_n",{n:k.n}))}
function tplItem(t,i){
  var img=/^https?:\/\//i.test(t.image_url||"")?'<img src="'+esc(t.image_url)+'" alt="" loading="lazy" decoding="async" onerror="this.remove()">':"";
  var url="https://template.gowithdme.com/";
  return'<li class="tb-it" style="--h:38;--i:'+i+'"><span class="tb-po tpl" style="--h:38">'+svg("bag","tb-i")+img+"</span>"
    +'<div class="tb-tx"><a class="tb-t" href="'+url+'" rel="noopener">'+esc(t.name||"Template")+'</a><span class="tb-m">'+esc(t.tagline||"")+'</span><span class="tb-tags">'+tag(tr("tb_tag_tpl"))+"</span></div>"
    +'<a class="tb-btn tb-go" href="'+url+'" rel="noopener" aria-label="'+esc(tr("tb_view_tpl")+": "+(t.name||""))+'">'+esc(tr("tb_view_tpl"))+svg("go")+"</a></li>";
}
function sec(ico,hue,title,inner){return'<section class="tb-sec" style="--h:'+hue+'"><h3><span class="tb-ic">'+svg(ico)+"</span>"+esc(title)+"</h3>"+inner+"</section>"}

function render(A,R,ctx){
  var city=ctx.city,days=ctx.days,n=function(x){return NF.format(x)};
  var allActive=A.events().filter(function(e){return K.active(e,ctx.today)});
  var cityCount=city?allActive.filter(function(e){return K.norm(e.city)===K.norm(city)}).length:allActive.length;
  var endAll=K.pickEnding(A.events(),ctx.today,city,999).length;
  var newCount=K.pickFresh(A.events(),ctx.since,ctx.today,city,999).length+R.tpl.length;
  var sum=ctx.w?tr("tb_sum",{w:ctx.w}):tr("tb_sum_now");
  var i=0,h="";

  /* Baru diupload: event baru (dan template baru). Kosong -> kalimat yang diminta. */
  var fresh=R.fresh.map(function(e){return item(A,e,i++,150,tag(tr("tb_tag_new")))}).join("")+R.tpl.map(function(t){return tplItem(t,i++)}).join("");
  h+=sec("spark",150,tr("tb_s_new"),fresh?'<ul class="tb-list">'+fresh+"</ul>"
    :'<div class="tb-empty">'+svg("spark","tb-ei")+"<div><b>"+esc(tr("tb_empty"))+"</b></div></div>");

  /* Paling ramai: hanya bila server memberi data. */
  if(R.hot.items.length)h+=sec("flame",30,R.hot.scope==="city"&&city?tr("tb_s_hot")+" · "+city:tr("tb_s_hot_all"),'<ul class="tb-list">'+R.hot.items.map(function(x){
    return item(A,x.e,i++,30,tag("🔥 "+(x.views===1?tr("tb_views1"):tr("tb_views",{n:n(x.views)}))))}).join("")+"</ul>");

  /* Di kota pengguna. Belum pilih kota -> ajakan memilih (bukan menebak). */
  if(city){if(R.city.length)h+=sec("pin",200,tr("tb_s_city",{c:city}),'<ul class="tb-list">'+R.city.map(function(e){return item(A,e,i++,200,"")}).join("")+"</ul>")}
  else h+=sec("pin",200,tr("tb_city_none"),'<div class="tb-ask"><p>'+esc(tr("tb_city_ask"))+'</p><button class="tb-btn" type="button" data-tb="city">'+esc(tr("tb_city_none"))+svg("go")+"</button></div>");

  /* Segera berakhir. */
  if(R.ending.length)h+=sec("clock",18,tr("tb_s_end"),'<ul class="tb-list">'+R.ending.map(function(e){return item(A,e,i++,18,endTag(K.daysLeft(e,ctx.today)))}).join("")+"</ul>");

  return'<header class="tb-hero"><div class="tb-av" aria-hidden="true">'+svg("spark","tb-avi")+'</div><div class="tb-hd"><p class="tb-k">'+esc(tr("tb_k"))+'</p><h2 id="tbTitle">'+esc(tr("tb_h"))+'</h2><p class="tb-sum">'+esc(sum)+"</p></div>"
    +'<button class="tb-x" type="button" data-tb="close" aria-label="'+esc(tr("tb_close"))+'">'+svg("x")+"</button>"
    +'<button class="tb-cityb" type="button" data-tb="city">'+svg("pin")+"<span>"+esc(city?tr("tb_city",{c:city}):tr("tb_city_none"))+"</span>"+(city?"<u>"+esc(tr("tb_city_chg"))+"</u>":"")+"</button>"
    +'<div class="tb-kpi"><div class="tb-kp"><b>'+n(newCount)+"</b><span>"+esc(tr("tb_kpi_new"))+'</span></div>'
    +'<div class="tb-kp"><b>'+n(cityCount)+"</b><span>"+esc(city?tr("tb_kpi_city"):tr("tb_kpi_all"))+"</span></div>"
    +'<div class="tb-kp'+(endAll?" warn":"")+'"><b>'+n(endAll)+"</b><span>"+esc(tr("tb_kpi_end"))+"</span></div></div></header>"
    +'<div class="tb-body">'+h+'<p class="tb-foot">'+esc(tr("tb_foot"))+"</p></div>"
    +'<footer class="tb-ft"><button class="btn ghost" type="button" data-tb="close">'+esc(tr("tb_later"))+'</button><a class="btn pri" href="event">'+esc(tr("tb_all"))+"</a></footer>";
}

function ensure(){
  if(dlg)return dlg;
  dlg=d.createElement("dialog");dlg.className="tb-sheet";dlg.setAttribute("aria-labelledby","tbTitle");dlg.setAttribute("aria-label",tr("tb_aria"));d.body.appendChild(dlg);
  dlg.addEventListener("click",function(ev){
    if(ev.target===dlg)return dlg.close();
    var b=ev.target.closest("[data-tb]");if(!b)return;
    if(b.dataset.tb==="close")return dlg.close();
    if(b.dataset.tb==="city"){dlg.close();var o=d.getElementById("locScopeChange")||d.getElementById("railLocOpen")||d.getElementById("tbLocBtn");if(o)o.click()}
  });
  return dlg;
}

/* Ambil semua yang dibutuhkan, susun, tampilkan. */
function show(A,last,now,force){
  var city=K.cityOf(ls("gwm_loc"),ls("gwm_tcity")),tdy=today();
  var base=K.baseline(last||now-7*864e5,now);
  return Promise.all([loadHot(),base?loadTpl():Promise.resolve([])]).then(function(v){
    var R=K.compose({events:A.events(),since:base,today:tdy,city:city,rows:v[0],tpl:v[1]});
    var ctx={city:city,today:tdy,since:base,w:last?when(A,base,now):""};
    var d0=ensure();d0.innerHTML=render(A,R,ctx);
    if(!d0.open){try{d0.showModal()}catch(e){d0.setAttribute("open","")}}
    var b=d0.querySelector(".tb-body");if(b)b.scrollTop=0;
  });
}

function start(){
  var A=W.IB_Api,now=Date.now(),last=ls(LAST),qs=new URLSearchParams(location.search),force=qs.get("terbaru")==="1";
  if(!A||!A.ready)return;
  if(!K.shouldShow(last,now,force)){settled=true;touch();return}
  /* Jangan menutupi tampilan lain: ada dialog terbuka atau pengunjung membuka event tertentu -> coba lagi kunjungan berikutnya. */
  setTimeout(function(){
    if(d.querySelector("dialog[open]")||(qs.get("e")&&!force)){return}
    settled=true;touch();
    show(A,last?+last:0,now,force).catch(function(){});
  },900);
}

d.addEventListener("visibilitychange",function(){if(d.hidden)touch()});
W.addEventListener("pagehide",touch);
/* Pengunjung pertama: hanya mencatat waktu, kartu muncul pada kunjungan kembali. */
if(!ls(LAST)&&!/[?&]terbaru=1/.test(location.search)){settled=true;touch()}
d.addEventListener("ib:ready",start);
if(W.IB_Api&&W.IB_Api.ready)start();
})();
