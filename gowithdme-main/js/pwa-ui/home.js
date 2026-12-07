/* Home versi aplikasi. Data sama dengan versi situs: ajakan (invitations_public) = "plan", event dari IB_loadEvents. */
(function(){
var d=document,box=d.getElementById("pwHome"),C=window.IB_PwaCore;
if(!box||!C||!d.documentElement.classList.contains("gwm-app")||d.documentElement.classList.contains("gwm-app-pane"))return;
var en=d.documentElement.lang==="en",LOC=en?"en-GB":"id-ID",sb=window.sb,REG=window.IB_REGIONS||{};
var T=en?{hi:"Hi, {n}",friend:"You",sub:"What do you want to do today?",ph:"Search concerts, films, friends...",
  all:"All",konser:"Concerts",nonton:"Watch",nongkrong:"Hangout",olahraga:"Sports",kuliner:"Food",
  now:"Until",today:"Today",week:"This week",near:"Near me",free:"Free",plans:"Nearest plans",seeAll:"See all",
  join:"Join",full:"Full",mine:"Your plan",pending:"Pending",joined:"Joined",left:"{n} slots left",
  empty:"No plans near you yet, be the first to create one",create:"Create Plan",friends:"Your chat friends",
  noFriends:"No chats yet. Join a plan and start getting to know people.",loginFriends:"Log in to see your chat friends.",login:"Log in",
  events:"Upcoming events",noEvents:"No events match this filter.",more:"More",error:"Couldn't load data.",retry:"Try again",
  city:"Choose your city",allCity:"All cities",close:"Close",searchAll:"Search the whole site",filters:"Quick filters",filterBtn:"Filters",filterTip:"Filter events: today, this week and more",done:"Done",findPlan:"Find a plan",cats:"Categories",
  hike:"Hiking",comm:"Community",mates:"Find buddies",saved:"Saved",submit:"Submit event",ticket:"Ticket transfer",blog:"Blog",help:"Help",
  deals:"Deals",promo:"Advertise",lang:"Bahasa Indonesia",theme:"Light / dark",install:"Install app",logout:"Log out"}
:{hi:"Hai, {n}",friend:"Kamu",sub:"Mau nonton apa hari ini?",ph:"Cari konser, film, teman...",
  all:"Semua",konser:"Konser",nonton:"Nonton",nongkrong:"Nongkrong",olahraga:"Olahraga",kuliner:"Kuliner",
  now:"Sampai",today:"Hari Ini",week:"Minggu Ini",near:"Dekat Aku",free:"Gratis",plans:"Plan Terdekat",seeAll:"Lihat semua",
  join:"Gabung",full:"Penuh",mine:"Plan kamu",pending:"Menunggu",joined:"Bergabung",left:"Sisa {n} slot",
  empty:"Belum ada plan di dekatmu, yuk buat yang pertama",create:"Buat Plan",friends:"Teman Chat",
  noFriends:"Belum ada obrolan. Gabung plan dan mulai kenalan.",loginFriends:"Masuk untuk melihat teman chat kamu.",login:"Masuk",
  events:"Event Mendatang",noEvents:"Tidak ada event yang cocok dengan filter ini.",more:"Lainnya",error:"Gagal memuat data.",retry:"Coba lagi",
  city:"Pilih kotamu",allCity:"Semua kota",close:"Tutup",searchAll:"Cari di seluruh situs",filters:"Filter cepat",filterBtn:"Filter",filterTip:"Saring event: hari ini, pekan ini, dan lainnya",done:"Selesai",findPlan:"Cari plan",cats:"Kategori",
  hike:"Naik Gunung",comm:"Komunitas",mates:"Cari Teman",saved:"Tersimpan",submit:"Ajukan Event",ticket:"Pindah Tiket",blog:"Blog",help:"Bantuan",
  deals:"Deals",promo:"Pasang Iklan",lang:"English",theme:"Terang / gelap",install:"Pasang aplikasi",logout:"Keluar"};

function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function rd(k){try{return localStorage.getItem(k)||""}catch(e){return""}}
function wr(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function savedCity(){var c=rd("gwm_app_city");if(c)return c==="*"?"":c;
  try{var l=JSON.parse(rd("gwm_loc")||"null");if(l&&l.city&&l.city!=="semua")return l.city}catch(e){}
  var t=rd("gwm_tcity");return t&&t!=="*"?t:""}
function provOf(c){if(!c)return"";for(var p in REG)if(REG[p].indexOf(c)>-1)return p;return""}
var today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta"}).format(new Date());
function dfmt(s,short){return s?new Date(s+"T00:00:00").toLocaleDateString(LOC,short?{day:"numeric",month:"short"}:{weekday:"short",day:"numeric",month:"short"}):""}
/* yang sudah mulai tapi belum selesai tidak ditampilkan dengan tanggal lampau */
function when(x){return x.start&&x.start<today&&x.end&&x.end>=today?T.now+" "+dfmt(x.end,true):dfmt(x.start)}
function purl(u){u=String(u||"");return !u?"":/^(https?:|data:|\/\/)/.test(u)?u:"../"+u.replace(/^\//,"")}
var st={cat:"",when:"",near:false,free:false,q:"",city:savedCity(),me:null,plans:null,events:null,mine:{},friends:null,err:false};

var IC={hike:'<path d="M3 20l6-11 4 6 2-3 6 8z"/>',comm:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.5a6 6 0 0 1 3 5.5"/>',
  mates:'<circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/>',deals:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
  blog:'<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/>',
  sliders:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'};
function ico(k){return'<svg viewBox="0 0 24 24" aria-hidden="true">'+IC[k]+'</svg>'}
var skCards='<div class="pw-sk pw-skcard"></div><div class="pw-sk pw-skcard"></div>';
function chip(attr,val,label,on){return'<button type="button" data-'+attr+'="'+val+'" aria-pressed="'+!!on+'">'+esc(label)+'</button>'}
box.innerHTML=
 '<section class="pw-hero"><h1 id="pwHi">'+esc(T.hi.replace("{n}",T.friend))+'</h1><p>'+esc(T.sub)+'</p>'+
 '<form class="pw-search" id="pwSearch" role="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" id="pwQ" placeholder="'+esc(T.ph)+'" aria-label="'+esc(T.ph)+'" enterkeyhint="search" autocomplete="off"></form>'+
 '<a class="pw-all" id="pwAll" hidden></a></section>'+
 '<div class="pw-catbar"><div class="pw-chips pw-cats" role="group" aria-label="'+T.cats+'">'+["","konser","nonton","nongkrong","olahraga","kuliner"].map(function(c){return chip("cat",c,T[c||"all"],!c)}).join("")+'</div>'+
 '<button type="button" class="pw-fbtn" id="pwFilter" aria-label="'+esc(T.filterBtn)+'" data-tip="'+esc(T.filterTip)+'" aria-haspopup="dialog">'+ico("sliders")+'<b class="pw-fc" id="pwFc" hidden></b></button></div>'+
 '<dialog class="pw-sheet" id="pwFilterSheet"><h3>'+T.filters+'</h3><div class="pw-chips pw-quick" role="group" aria-label="'+T.filters+'">'+chip("when","today",T.today)+chip("when","week",T.week)+chip("t","near",T.near)+chip("t","free",T.free)+'</div><button type="button" class="pw-btn" data-fclose>'+T.done+'</button></dialog>'+
 '<nav class="pw-sc" aria-label="'+esc(T.more)+'">'+[["gunung","hike",T.hike],["komunitas","comm",T.comm],["teman","mates",T.mates],["#deals","deals",T.deals],["https://blog.gowithdme.com/","blog",T.blog]]
  .map(function(x){return'<a href="'+x[0]+'"><i>'+ico(x[1])+'</i><span>'+esc(x[2])+'</span></a>'}).join("")+'</nav>'+
 '<section><div class="pw-h"><h2>'+T.plans+'</h2><a href="teman">'+T.seeAll+'</a></div><div id="pwPlans"><div class="pw-rail">'+skCards+'</div></div></section>'+
 '<section><div class="pw-h"><h2>'+T.friends+'</h2><a href="pesan">'+T.seeAll+'</a></div><div id="pwFriends"><div class="pw-rail"><div class="pw-sk pw-skav"></div><div class="pw-sk pw-skav"></div><div class="pw-sk pw-skav"></div><div class="pw-sk pw-skav"></div></div></div></section>'+
 '<section><div class="pw-h"><h2>'+T.events+'</h2><a href="event">'+T.seeAll+'</a></div><div id="pwEvents"><div class="pw-sk pw-skrow"></div><div class="pw-sk pw-skrow"></div></div></section>'+
 '';

function empty(){return'<div class="pw-empty"><svg viewBox="0 0 160 100" aria-hidden="true"><ellipse cx="80" cy="90" rx="62" ry="7" class="e-s"/><path class="e-m" d="M18 88L58 34l22 29 16-19 46 44z"/><circle class="e-a" cx="122" cy="24" r="13"/><path class="e-p" d="M80 12c-11 0-19 8-19 18 0 13 19 30 19 30s19-17 19-30c0-10-8-18-19-18z"/><path class="e-w" d="M80 22v16M72 30h16"/></svg><p>'+esc(T.empty)+'</p><a class="pw-btn" href="teman?new=1">'+T.create+'</a></div>'}

function planAction(p){
  if(p.mine)return'<a class="pw-btn ghost" href="teman?i='+encodeURIComponent(p.id)+'">'+T.mine+'</a>';
  var s=st.mine[p.id];
  if(s==="approved")return'<a class="pw-btn ghost" href="teman?i='+encodeURIComponent(p.id)+'">'+T.joined+'</a>';
  if(s==="pending")return'<a class="pw-btn ghost" href="teman?i='+encodeURIComponent(p.id)+'">'+T.pending+'</a>';
  /* ditolak/dikeluarkan: halaman Cari Teman yang menjelaskan statusnya */
  if(s&&s!=="left")return'<a class="pw-btn ghost" href="teman?i='+encodeURIComponent(p.id)+'">'+T.seeAll+'</a>';
  if(!p.slots)return'<button class="pw-btn" disabled>'+T.full+'</button>';
  return'<button class="pw-btn" type="button" data-join="'+esc(p.id)+'">'+T.join+'</button>'}
function planCard(p){
  var href="teman?i="+encodeURIComponent(p.id),img=purl(p.poster);
  return'<article class="pw-card"><a class="pw-card-img pw-g-'+esc(p.niche||"x")+'" href="'+href+'" tabindex="-1" aria-hidden="true">'+(img?'<img src="'+esc(img)+'" alt="" loading="lazy">':'<span>'+esc((p.title||"?").charAt(0).toUpperCase())+'</span>')+'</a>'+
   '<div class="pw-card-b"><h3><a href="'+href+'">'+esc(p.title)+'</a></h3><p>'+esc([when(p),p.city||"Online"].filter(Boolean).join(" · "))+'</p>'+
   '<div class="pw-card-f"><small>'+(p.slots?esc(T.left.replace("{n}",p.slots)):T.full)+'</small>'+planAction(p)+'</div></div></article>'}

function paint(){
  var pl=d.getElementById("pwPlans"),ev=d.getElementById("pwEvents");
  if(st.err){pl.innerHTML=ev.innerHTML='<div class="pw-empty"><p>'+T.error+'</p><button class="pw-btn" type="button" data-retry>'+T.retry+'</button></div>';return}
  var near=d.querySelector('[data-t="near"]');near.textContent=st.near&&st.city?T.near+" · "+st.city:T.near;
  var fc=(st.when?1:0)+(st.near?1:0)+(st.free?1:0),fb=d.getElementById("pwFc");fb.hidden=!fc;fb.textContent=fc;d.getElementById("pwFilter").dataset.on=!!fc;
  if(st.plans){var L=C.filter(st.plans,st,today,provOf).slice(0,12);
    pl.innerHTML=L.length?'<div class="pw-rail">'+L.map(planCard).join("")+'</div>':empty()}
  if(st.events){var E=C.filter(st.events,st,today,provOf).slice(0,st.q?20:6);
    ev.innerHTML=E.length?E.map(function(e){var img=purl(e.poster);
      return'<button type="button" class="pw-row" data-ev="'+esc(e.id)+'" data-slug="'+esc(e.slug||e.id)+'">'+(img?'<img src="'+esc(img)+'" alt="" loading="lazy">':'<i></i>')+
       '<span><b>'+esc(e.title)+'</b><small>'+esc([when(e),e.city].filter(Boolean).join(" · "))+'</small>'+(e.price&&C.shortPrice(e.price,en)?'<em title="'+esc(e.price)+'">'+esc(C.shortPrice(e.price,en))+'</em>':'')+'</span></button>'}).join(""):'<p class="pw-note">'+T.noEvents+'</p>'}
  paintFriends()}
function paintFriends(){
  var f=d.getElementById("pwFriends");
  if(!st.me){f.innerHTML='<p class="pw-note">'+T.loginFriends+' <a href="login">'+T.login+'</a></p>';return}
  if(!st.friends)return;
  var q=st.q.trim().toLowerCase(),L=st.friends.filter(function(x){return !q||String(x.nickname||"").toLowerCase().indexOf(q)>-1});
  f.innerHTML=L.length?'<div class="pw-rail pw-friends">'+L.map(function(x){var n=x.nickname||"?";
    return'<a href="pesan?t='+encodeURIComponent(x.thread_id)+'"><span>'+(x.avatar_url?'<img src="'+esc(x.avatar_url)+'" alt="">':esc(n.charAt(0).toUpperCase()))+(x.unread?'<b class="pw-count">'+(x.unread>99?"99+":+x.unread)+'</b>':'')+'</span><small>'+esc(n)+'</small></a>'}).join("")+'</div>'
    :'<div class="pw-chat0"><span>'+T.noFriends+'</span><a class="pw-btn ghost" href="teman">'+T.findPlan+'</a></div>'}

function load(){
  st.err=false;
  var ses=sb?sb.auth.getSession().then(function(r){return r.data.session&&r.data.session.user||null},function(){return null}):Promise.resolve(null);
  var evs=window.IB_loadEvents().then(function(r){return r},function(){return null});
  var inv=sb?sb.from("invitations_public").select("*").order("created_at",{ascending:false}).limit(300).then(function(r){return r.error?null:r.data||[]},function(){return null}):Promise.resolve(null);
  Promise.all([ses,evs,inv]).then(function(x){
    st.me=x[0];box.setAttribute("aria-busy","false");
    if(x[1]===null&&x[2]===null){st.err=true;return paint()}
    var byId={};(x[1]||[]).forEach(function(e){byId[e.id]=e});
    st.events=(x[1]||[]).filter(function(e){return (e.end_date||e.event_date)>=today}).map(function(e){
      return{id:e.id,slug:e.slug,title:en&&e.title_en?e.title_en:e.title,city:e.city,venue:e.venue,lineup:e.lineup,category:e.category,start:e.event_date,end:e.end_date||e.event_date,price:e.price_label,poster:e.poster_url}});
    st.plans=(x[2]||[]).map(function(i){var e=byId[i.event_id]||{};
      return{id:i.id,title:i.title,city:i.reach==="online"?"":i.city||e.city,start:i.when_date||e.event_date,end:i.event_id?e.end_date:null,
        niche:i.niche,tags:i.tags||[],category:e.category,price:i.cost_share||e.price_label,poster:e.poster_url,eventTitle:i.event_title,host:i.host_name,
        status:i.status,mine:!!i.is_mine,slots:C.slotsLeft(i)}});
    paint();
    if(st.me)personal();
  }).catch(function(){st.err=true;paint()})}
/* nama depan dari data akun yang masuk: nama panggilan profil, lalu nama akun (mis. Google) */
function greet(user,profile){var m=user&&user.user_metadata||{},p=profile||{};
  var n=C.firstName([p.nickname,m.nickname,m.first_name,m.given_name,m.full_name,m.name]);
  d.getElementById("pwHi").textContent=T.hi.replace("{n}",function(){return n||T.friend})}
function personal(){
  greet(st.me,{});
  if(window.getMe)window.getMe().then(function(m){if(m)greet(m.user,m.profile)}).catch(function(){});
  sb.from("invitation_members").select("invitation_id,status").eq("user_id",st.me.id).then(function(r){
    st.mine={};(r.data||[]).forEach(function(m){st.mine[m.invitation_id]=m.status});paint()},function(){});
  sb.rpc("chat_inbox").then(function(r){st.friends=(r.data||[]).filter(function(t){return t.status==="accepted"&&!t.blocked});paintFriends()},
    function(){st.friends=[];paintFriends()})}

function pickCity(){
  var dg=d.createElement("dialog");dg.className="pw-sheet";
  dg.innerHTML='<h3>'+T.city+'</h3><select><option value="">'+T.allCity+'</option>'+Object.keys(REG).map(function(p){return'<optgroup label="'+esc(window.IB_PROV?IB_PROV(p):p)+'">'+REG[p].map(function(c){return'<option'+(c===st.city?" selected":"")+'>'+esc(c)+'</option>'}).join("")+'</optgroup>'}).join("")+'</select><button type="button" class="pw-btn">'+T.close+'</button>';
  d.body.appendChild(dg);var s=dg.querySelector("select");
  s.onchange=function(){st.city=s.value;st.near=!!s.value;wr("gwm_app_city",s.value||"*");dg.close()};
  dg.querySelector("button").onclick=function(){dg.close()};
  dg.addEventListener("close",function(){dg.remove();var b=d.querySelector('[data-t="near"]');b.setAttribute("aria-pressed",st.near);paint()});
  dg.showModal()}

box.addEventListener("click",function(ev){
  var b=ev.target.closest("button");if(!b)return;
  if(b.id==="pwFilter"){d.getElementById("pwFilterSheet").showModal();return}
  if(b.hasAttribute("data-fclose")){d.getElementById("pwFilterSheet").close();return}
  if(b.dataset.cat!==undefined){st.cat=b.dataset.cat;[].forEach.call(box.querySelectorAll("[data-cat]"),function(x){x.setAttribute("aria-pressed",x===b)});return paint()}
  if(b.dataset.when){st.when=st.when===b.dataset.when?"":b.dataset.when;[].forEach.call(box.querySelectorAll("[data-when]"),function(x){x.setAttribute("aria-pressed",x.dataset.when===st.when)});return paint()}
  if(b.dataset.t==="free"){st.free=!st.free;b.setAttribute("aria-pressed",st.free);return paint()}
  if(b.dataset.t==="near"){if(!st.near&&!st.city)return pickCity();
    /* ketuk kedua: ganti kota; "Semua kota" mematikan filter */
    if(st.near)return pickCity();st.near=true;b.setAttribute("aria-pressed",true);return paint()}
  if(b.dataset.join){if(window.IB_Ajakan&&window.IB_Ajakan.join){b.disabled=true;
      window.IB_Ajakan.join(b.dataset.join,st.me,load).then(function(){b.disabled=false},function(){b.disabled=false})}
    else location.href="teman?i="+encodeURIComponent(b.dataset.join);return}
  if(b.dataset.ev){if(!window.IB_OpenEv||window.IB_OpenEv(b.dataset.ev)===false)location.href="event?e="+encodeURIComponent(b.dataset.slug);return}
  if(b.hasAttribute("data-retry"))return load();
});
var q=d.getElementById("pwQ"),all=d.getElementById("pwAll");
q.addEventListener("input",function(){st.q=q.value;all.hidden=!q.value.trim();all.href="event?q="+encodeURIComponent(q.value.trim());all.textContent=T.searchAll+" →";paint()});
d.getElementById("pwSearch").addEventListener("submit",function(e){e.preventDefault();q.blur()});
var fs=d.getElementById("pwFilterSheet");
fs.addEventListener("click",function(e){if(e.target===fs)fs.close()});
/* poster gagal dimuat: buang gambarnya, jangan tampilkan ikon rusak */
box.addEventListener("error",function(e){var im=e.target;if(im.tagName!=="IMG")return;
  if(im.parentNode.classList.contains("pw-row"))im.replaceWith(d.createElement("i"));else im.remove()},true);
load();
})();
