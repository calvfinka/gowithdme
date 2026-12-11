/* Panel Pesan v3: dua kolom (daftar + percakapan), filter, sematkan/bisukan/arsip, balas, reaksi, tarik pesan, centang baca,
   indikator mengetik, cari pengguna dan isi chat, emoji, tempel/seret gambar, draf. Teks, gambar, voice note maks. 5 MB, hilang 10 menit.
   v3: pesan muncul langsung (Supabase Realtime), kirim optimistis + tombol kirim ulang, pratinjau foto/voice note,
   penanda "belum dibaca", dan KUNCI CHAT (PIN / sandi / sidik jari, tersimpan di perangkat).
   Aturan ditegakkan di supabase/schema_pesan.sql + schema_pesan_v2.sql + schema_pesan_v3.sql. */
(function(){
var tr0=window.IB_T||function(k){return k};
/* Teks v4. Sumber utama: tools/strings.py (-> js/i18n.js). Cadangan ini dipakai bila i18n.js belum dibangun ulang. */
var X={ms_dis_t:["Pesan hilang otomatis","Disappearing messages"],
 ms_dis_p:["Berlaku untuk pesan baru di percakapan ini, untuk kedua pihak. Pesan yang sudah ada tidak berubah.","Applies to new messages in this chat, for both people. Existing messages are not changed."],
 ms_dis_0:["Mati (pesan tersimpan)","Off (messages are kept)"],ms_dis_600:["10 menit","10 minutes"],ms_dis_3600:["1 jam","1 hour"],ms_dis_86400:["24 jam","24 hours"],ms_dis_604800:["7 hari","7 days"],
 ms_dis_on:["Pesan hilang otomatis: {t}","Disappearing messages: {t}"],ms_dis_ok:["Pengaturan disimpan.","Setting saved."],
 ms_empty_msgs:["Belum ada pesan. Mulai dengan menyapa 👋","No messages yet. Say hi 👋"],
 ms_online:["online","online"],ms_seen_today:["terakhir dilihat hari ini {t}","last seen today at {t}"],ms_seen_yday:["terakhir dilihat kemarin {t}","last seen yesterday at {t}"],ms_seen_on:["terakhir dilihat {t}","last seen {t}"],
 ms_pres_hide:["Sembunyikan status online","Hide online status"],ms_pres_show:["Tampilkan status online","Show online status"],
 ms_pres_off:["Status online disembunyikan. Kamu juga tidak bisa melihat status orang lain.","Online status hidden. You also can't see other people's status."],ms_pres_on:["Status online ditampilkan.","Online status shown."],
 ms_d_d:[" hr","d"],ms_d_h:[" j","h"],ms_tk_sent:["Terkirim","Sent"],ms_tk_dlv:["Sampai","Delivered"],ms_tk_read:["Dibaca","Read"]};
function tr(k,a){var v=tr0(k,a);if(v===k&&X[k]){v=X[k][window.IB_LANG==="en"?1:0];if(a)v=v.replace(/\{(\w+)\}/g,function(m,x){return a[x]!=null?a[x]:m})}return v}
if(!window.sb){msg(tr("a_notready"),"err");return}
var root=$("pRoot"),Q=new URLSearchParams(location.search),me=null,MAX=5*1024*1024,BASE=document.title;
var EXT={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","audio/webm":"webm","audio/ogg":"ogg","audio/mp4":"mp4","audio/mpeg":"mp3"};
var RX6=["👍","❤️","😂","😮","😢","🙏"];
var EMO=["😀","😂","😍","🥰","😊","😉","😎","🤔","😅","😢","😭","😡","👍","👎","🙏","👏","🙌","💪","🔥","🎉","❤️","💚","✨","👋","🤝","⛰️","🏕️","🎶","🎤","🎫","🚗","📍"];
var st={inbox:[],f:"all",q:"",th:null,ms:{},nodes:{},reply:null,gch:null,tch:null,iI:null,pT:null,pushed:false,tick:null,rec:null,lastTyp:0,typTO:null,typing:false,stick:true,rt:null,pop:null,out:{},hits:{},qSeq:0,qT:null,rtOk:false,rxCh:null,lastSync:0,lastInbox:0,gen:0,prT:null,pShow:true,dlvT:0,dlvAt:0,divDone:false,un:null,lm:null,act:Date.now(),hideAt:0,mrT:null};
var I={plus:'<path d="M12 5v14M5 12h14"/>',more:'<circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/>',back:'<path d="M15 18l-6-6 6-6"/>',
send:'<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>',img:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10a7 7 0 01-14 0M12 17v5"/>',smile:'<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
reply:'<path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 00-4-4H4"/>',pin:'<path d="M12 17v5M9 3h6l-1 7 3 3H7l3-3-1-7z"/>',mute:'<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/>',
arch:'<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 002 2h12a2 2 0 002-2V8M10 12h4"/>',x:'<path d="M18 6L6 18M6 6l12 12"/>',flag:'<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/>',trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',down:'<path d="M12 5v14M5 12l7 7 7-7"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',ban:'<circle cx="12" cy="12" r="10"/><path d="M4.9 4.9l14.2 14.2"/>',chk:'<path d="M5 12l5 5L20 7"/>',srch:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',chat:'<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>',
lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',fp:'<path d="M12 11v3a5 5 0 01-1 3M8 14a4 4 0 018 0c0 2-.5 4-1.5 5.5M5 12a7 7 0 0114 0c0 3-.3 5-1 7M9 20c.7-1.5 1-3 1-5"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',warn:'<path d="M12 3l10 18H2L12 3zM12 10v5M12 18h.01"/>',retry:'<path d="M3 12a9 9 0 0115-6.7L21 8M21 3v5h-5M21 12a9 9 0 01-15 6.7L3 16M3 21v-5h5"/>'};
function uid(){try{if(crypto.randomUUID)return crypto.randomUUID()}catch(e){}
  return"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==="x"?r:r&3|8).toString(16)})}
function lsg(k){try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}}
function lss(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function ic(n){return'<svg class="mi" viewBox="0 0 24 24" aria-hidden="true">'+I[n]+"</svg>"}
function toast(m){var t=$("toast");if(!t)return;t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove("on")},Math.max(2800,m.length*60))}
function av(p){var u=p.avatar_url;return'<span class="pav" aria-hidden="true"'+(u?' style="background:center/cover url(\''+esc(u).replace(/\'/g,"%27")+'\')"':"")+'>'+(u?"":esc((p.nickname||"?").charAt(0).toUpperCase()))+'</span>'}
function nm(p){return p.nickname||tr("k_user")}
/* centang terverifikasi + label "Resmi" untuk akun resmi GoWithDME (id-nya dari RPC official_uid) */
function vb(p){if(!p.verified)return"";var t=esc(tr("pf_b_verified"));return' <i class="pf-ck mp-vk" title="'+t+'" aria-label="'+t+'">✓</i>'+(st.off&&p.other_id===st.off?' <em class="mp-off">'+esc(tr("ms_official"))+"</em>":"")}
function expAt(m){var t=Date.parse(m.expires_at);return isNaN(t)?Infinity:t}
function ldur(s){return s>=86400?Math.floor(s/86400)+tr("ms_d_d"):s>=3600?Math.floor(s/3600)+tr("ms_d_h")+" "+Math.floor(s%3600/60)+"m":mmss(s)}
function mmss(s){s=Math.max(0,Math.floor(s));return Math.floor(s/60)+":"+("0"+s%60).slice(-2)}
function loc(){return window.IB_LANG==="en"?"en-GB":"id-ID"}
function hm(ts){try{return new Date(ts).toLocaleTimeString(loc(),{hour:"2-digit",minute:"2-digit"})}catch(e){return""}}
function rel(ts){var d=new Date(ts),n=new Date();if(d.toDateString()===n.toDateString())return hm(ts);
  var y=new Date(n);y.setDate(n.getDate()-1);if(d.toDateString()===y.toDateString())return tr("ms_yday");
  try{return d.toLocaleDateString(loc(),{day:"2-digit",month:"short"})}catch(e){return""}}
function fail(e){root.innerHTML="";msg(/chat_|schema cache|does not exist/i.test(e&&e.message||"")?tr("ms_sql"):(e&&e.message)||tr("ms_err"),"err")}
function need(){root.innerHTML='<div class="card"><p>'+esc(tr("ms_need"))+'</p><a class="btn" href="login?next=pesan">'+esc(tr("ms_login"))+'</a></div>'}
function isReq(x){return x.status==="request"&&x.started_by!==me.id}
function snip(m){return m.kind==="image"?"🖼 "+tr("ms_img"):m.kind==="voice"?"🎤 "+tr("ms_vn"):(m.body||"").slice(0,80)}
/* ---------- Popover & dialog ---------- */
function closePop(){if(st.pop){st.pop.remove();st.pop=null;document.removeEventListener("click",popOut,true);document.removeEventListener("keydown",popKey,true)}}
function popOut(ev){if(st.pop&&!st.pop.contains(ev.target))closePop()}
function popKey(ev){if(ev.key==="Escape"){ev.stopPropagation();closePop()}}
function pop(anchor,items,emoji){closePop();var p=document.createElement("div");p.className="mp-pop";p.setAttribute("role","menu");
  p.innerHTML=(emoji?'<div class="mp-em" role="group">'+RX6.map(function(e){return'<button type="button" data-e="'+e+'" aria-label="'+e+'">'+e+'</button>'}).join("")+'</div>':"")+
    items.map(function(it,i){return'<button type="button" role="menuitem" data-i="'+i+'"'+(it.danger?' class="dg"':"")+'>'+ic(it.ic)+'<span>'+esc(it.t)+'</span></button>'}).join("");
  document.body.appendChild(p);
  var r=anchor.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight,l=Math.min(Math.max(8,r.right-w),window.innerWidth-w-8),t=r.bottom+6;
  if(t+h>window.innerHeight-8)t=Math.max(8,r.top-h-6);p.style.left=l+"px";p.style.top=t+"px";
  p.addEventListener("click",function(ev){var b=ev.target.closest("button");if(!b)return;
    if(b.dataset.e){closePop();return emoji(b.dataset.e)}
    var it=items[+b.dataset.i];closePop();if(it)it.fn()});
  st.pop=p;setTimeout(function(){document.addEventListener("click",popOut,true);document.addEventListener("keydown",popKey,true)},0);
  var f=p.querySelector("button");if(f)f.focus()}
function askDlg(o){return new Promise(function(res){
  var d=document.createElement("dialog");d.className="aqd";
  d.innerHTML='<form method="dialog" class="aqf"><h3>'+esc(o.title||"")+'</h3>'+(o.text?'<p>'+esc(o.text)+'</p>':'')+
   (o.input?'<textarea name="v" rows="3" maxlength="200" placeholder="'+esc(o.ph||"")+'"></textarea>':'')+
   '<div class="row"><button class="btn ghost sm" value="no" formnovalidate>'+esc(tr("k_cancel")||"Batal")+'</button><button class="btn pri sm" value="ok">'+esc(o.ok||tr("k_yes")||"Ya")+'</button></div></form>';
  document.body.appendChild(d);
  d.addEventListener("close",function(){var v=d.querySelector("textarea"),ok=d.returnValue==="ok";res(ok?(v?v.value.trim():true):null);d.remove()});
  d.showModal();var t=d.querySelector("textarea");if(t)t.focus()})}
/* ---------- Kerangka ---------- */
function shell(){
  root.innerHTML='<div class="mp" id="mp"><aside class="mp-side" aria-label="'+esc(tr("ms_all"))+'">'+
   '<div class="mp-sh"><h1>'+esc(tr("ms_h"))+'</h1><div class="mp-sa"><button class="ico-btn" data-x="new" type="button" aria-label="'+esc(tr("ms_new"))+'" title="'+esc(tr("ms_new"))+'">'+ic("plus")+'</button><button class="ico-btn" data-x="smenu" type="button" aria-label="'+esc(tr("ms_more"))+'">'+ic("more")+'</button></div></div>'+
   '<label class="mp-sr">'+ic("srch")+'<input id="mpQ" type="search" autocomplete="off" enterkeyhint="search" placeholder="'+esc(tr("ms_search"))+'" aria-label="'+esc(tr("ms_search"))+'"><button class="mp-sx" data-x="clr" type="button" aria-label="'+esc(tr("ms_close"))+'" hidden>'+ic("x")+'</button></label>'+
   '<div class="mp-chips" id="mpChips" role="tablist"></div><div class="mp-list" id="mpList" aria-live="polite"></div>'+
   '<button class="mp-fab" data-x="new" type="button" aria-label="'+esc(tr("ms_new"))+'" title="'+esc(tr("ms_new"))+'">'+ic("chat")+'</button></aside>'+
   '<section class="mp-main" id="mpMain"></section></div>';
  placeholder()}
function placeholder(){var m=$("mpMain");if(m)m.innerHTML='<div class="mp-ph"><span class="mp-phi">'+ic("chat")+'</span><p>'+esc(tr("ms_pick"))+'</p><button class="btn pri" data-x="new" type="button">'+esc(tr("ms_new"))+'</button></div>'}
/* ---------- Kotak masuk ---------- */
function loadOff(){if(st.off!==undefined)return;st.off=null;sb.rpc("official_uid").then(function(r){if(!r.error&&r.data){st.off=r.data;if(st.inbox.length){drawList();if(st.th)drawHead()}}})}
function loadInbox(cb){loadOff();sb.rpc("chat_inbox").then(function(r){
  if(r.error){if(!$("mp"))return fail(r.error);return}
  st.inbox=r.data||[];st.lastInbox=Date.now();drawList();syncTh();title();if(Date.now()-st.dlvAt>20000&&st.inbox.some(function(x){return x.unread>0}))markDlv();if(cb)cb()})}
/* Cari isi chat: hanya pesan teks yang masih aktif (10 menit). RLS membatasi ke percakapan milik sendiri; chat terkunci tidak ditampilkan. */
function snipAt(b,q){var i=b.toLowerCase().indexOf(q.toLowerCase()),s=Math.max(0,i-18);return(s?"…":"")+b.slice(s,s+70)}
function findText(q){var n=++st.qSeq;if(q.length<2){if(Object.keys(st.hits).length){st.hits={};drawList()}return}
  sb.from("chat_messages").select("thread_id,body").eq("kind","text").gt("expires_at",new Date().toISOString()).ilike("body","%"+q.replace(/[\\%_]/g,"\\$&")+"%").order("created_at",{ascending:false}).limit(40).then(function(r){
    if(n!==st.qSeq||r.error)return;var h={};(r.data||[]).forEach(function(m){if(!h[m.thread_id])h[m.thread_id]=snipAt(m.body||"",q)});st.hits=h;drawList()})}
function title(){var n=0;st.inbox.forEach(function(x){if(!x.muted&&!x.archived)n+=x.unread||0});document.title=(n?"("+n+") ":"")+BASE}
function counts(){var c={unread:0,req:0,arch:0};st.inbox.forEach(function(x){if(x.archived){c.arch++;return}if(isReq(x))c.req++;if(x.unread)c.unread++});return c}
function visible(){var q=st.q.toLowerCase();return st.inbox.filter(function(x){
  if(q)return nm(x).toLowerCase().indexOf(q)>=0||(!hasLock(x.thread_id)&&((x.last_body||"").toLowerCase().indexOf(q)>=0||!!st.hits[x.thread_id]));
  if(st.f==="arch")return x.archived;if(x.archived)return false;
  if(st.f==="unread")return x.unread>0;if(st.f==="req")return isReq(x);return !isReq(x)})}
function prev(x){return x.last_kind==="image"?"🖼 "+esc(tr("ms_img")):x.last_kind==="voice"?"🎤 "+esc(tr("ms_vn")):x.last_body?esc(x.last_body.slice(0,60)):'<i>'+esc(tr("ms_gone"))+'</i>'}
function row(x){var on=st.th&&st.th.thread_id===x.thread_id,L=hasLock(x.thread_id);
  var tk=!L&&x.last_mine&&x.last_kind?'<span class="mtk'+(x.last_read?" rd":"")+'">'+tkTxt(x.last_read,x.last_delivered)+'</span> ':"";
  return'<div class="mp-row'+(on?" on":"")+(x.unread?" unr":"")+'" data-t="'+x.thread_id+'" role="button" tabindex="0">'+av(x)+(!L&&x.peer_online?'<i class="mp-od" aria-hidden="true"></i>':"")+
   '<span class="mp-rb"><span class="mp-rt"><b>'+esc(nm(x))+vb(x)+'</b><time>'+(x.last_at?esc(rel(x.last_at)):"")+'</time></span>'+
   '<span class="mp-rp"><small>'+tk+(L?'<i>'+ic("lock")+' '+esc(tr("lk_row"))+'</i>':st.q&&st.hits[x.thread_id]&&(x.last_body||"").toLowerCase().indexOf(st.q.toLowerCase())<0?esc(st.hits[x.thread_id]):prev(x))+'</small><span class="mp-ri">'+(L?'<span class="mp-fl" title="'+esc(tr("lk_row"))+'">'+ic("lock")+'</span>':"")+(x.muted?'<span class="mp-fl" title="'+esc(tr("ms_muted"))+'">'+ic("mute")+'</span>':"")+(x.pinned?'<span class="mp-fl" title="'+esc(tr("ms_pinned"))+'">'+ic("pin")+'</span>':"")+(x.unread?'<em class="nb'+(x.muted?" mt":"")+'">'+x.unread+'</em>':"")+'</span></span></span>'+
   '<button class="mp-rm" data-x="rmenu" data-t="'+x.thread_id+'" type="button" aria-label="'+esc(tr("ms_more"))+'">'+ic("more")+'</button></div>'}
function drawList(){var L=$("mpList"),C=$("mpChips");if(!L)return;var c=counts(),V=visible();
  var chips=[["all",tr("ms_f_all")],["unread",tr("ms_f_unread"),c.unread],["req",tr("ms_f_req"),c.req]];
  var ch=chips.map(function(k){return'<button type="button" role="tab" aria-selected="'+(st.f===k[0])+'" class="mp-chip'+(st.f===k[0]&&!st.q?" on":"")+'" data-x="f" data-f="'+k[0]+'">'+esc(k[1])+(k[2]?' <em>'+k[2]+'</em>':"")+'</button>'}).join("");
  if(C.__h!==ch){C.__h=ch;C.innerHTML=ch}
  var h="";
  if(!st.q&&st.f==="arch")h+='<button type="button" class="mp-archh" data-x="f" data-f="all">'+ic("back")+'<span>'+esc(tr("ms_f_arch"))+'</span></button>';
  if(!st.q&&st.f==="all"&&c.req)h+='<button type="button" class="mp-reqb" data-x="f" data-f="req">'+ic("user")+'<span>'+esc(tr("ms_req_n",{n:c.req}))+'</span></button>';
  if(!st.q&&st.f==="all"&&c.arch)h+='<button type="button" class="mp-archb" data-x="f" data-f="arch">'+ic("arch")+'<span>'+esc(tr("ms_f_arch"))+'</span><em>'+c.arch+'</em></button>';
  if(V.length){var pin=V.filter(function(x){return x.pinned&&!st.q}),rest=V.filter(function(x){return st.q||!x.pinned});
    if(pin.length)h+='<h2 class="mp-gh">'+esc(tr("ms_pinned"))+'</h2>'+pin.map(row).join("");
    if(rest.length)h+=(pin.length?'<h2 class="mp-gh">'+esc(tr("ms_all"))+'</h2>':"")+rest.map(row).join("")}
  else h+='<p class="meta mp-empty">'+esc(st.inbox.length?tr("ms_noresult"):tr("ms_empty"))+'</p>';
  if(L.__h===h)return;L.__h=h;L.innerHTML=h}
function syncTh(){if(!st.th)return;var t=st.inbox.filter(function(x){return x.thread_id===st.th.thread_id})[0];if(!t)return;
  var ch=t.status!==st.th.status||t.blocked!==st.th.blocked,dc=t.disappear_s!==st.th.disappear_s;st.th=t;if(ch){drawHead();drawComp()}else if(dc)drawHead();else subline()}
/* ---------- Percakapan ---------- */
function setURL(id,mode){var u="pesan"+(id?"?t="+id:"");try{if(mode==="push"){history.pushState({mp:1},"",u);st.pushed=true}else history.replaceState({mp:id?1:0},"",u)}catch(e){}}
function leave(){clearInterval(st.pT);clearInterval(st.prT);clearInterval(st.tick);clearTimeout(st.typTO);clearTimeout(st.mrT);
  [st.tch].forEach(function(c){if(c){try{sb.removeChannel(c)}catch(e){}}});st.tch=null;
  if(st.rec){try{st.rec.stop()}catch(e){}}st.th=null;st.ms={};st.nodes={};st.reply=null;st.typing=false;closePop()}
function openThread(id,mode){var t=st.inbox.filter(function(x){return x.thread_id===id})[0];
  if(!t){return sb.rpc("chat_inbox").then(function(r){if(r.error)return fail(r.error);st.inbox=r.data||[];drawList();
    if(!st.inbox.some(function(x){return x.thread_id===id})){msg(tr("pf_nf"),"err");setURL(null,"replace");return placeholder()}openThread(id,mode)})}
  var had=!!st.th;if(mode==="push"&&had)mode="replace";leave();if(st.un&&st.un!==id)st.un=null;st.th=t;st.stick=true;st.divDone=false;st.gen++;if(mode)setURL(id,mode);
  $("mp").classList.add("has-t");drawList();
  if(lk(id)){lockScreen(t);return}
  $("mpMain").innerHTML='<div class="ms-h" id="mHead"></div><div id="mReq"></div><div id="mDis"></div>'+
   '<div class="ms-wrap"><div class="ms-list" id="mList" aria-live="polite"><div id="mItems"></div><p class="meta ms-gone" id="mGone" hidden>'+esc(tr("ms_empty_msgs"))+'</p></div>'+
   '<button type="button" class="mp-newp" id="mNew" data-x="bottom" hidden>'+ic("down")+'<span>'+esc(tr("ms_new_below"))+'</span></button></div><div id="mComp"></div>';
  drawHead();drawComp();restoreOut(id);loadThread();
  var L=$("mList");L.addEventListener("scroll",function(){st.stick=L.scrollHeight-L.scrollTop-L.clientHeight<80;if(st.stick)$("mNew").hidden=true});
  try{st.tch=sb.channel("typ-"+id,{config:{broadcast:{self:false}}}).on("broadcast",{event:"typ"},function(p){if(p&&p.payload&&p.payload.u!==me.id)typing()})
    .on("broadcast",{event:"uns"},function(){loadThread()}).on("broadcast",{event:"dis"},function(){loadInbox()}).on("broadcast",{event:"rx"},function(){loadRx()}).subscribe()}catch(e){}
  /* Realtime yang mengantar pesan; polling hanya cadangan (30 dtk bila Realtime hidup, 8 dtk bila tidak). */
  st.pT=setInterval(function(){if(st.rtOk&&Date.now()-st.lastSync<(document.hidden?90000:30000))return;loadThread()},8000);
  st.tick=setInterval(function(){left();idleChk()},1000);
  st.prT=setInterval(peerPoll,40000);peerPoll();
  var ta=$("mTxt");if(ta&&window.matchMedia&&matchMedia("(min-width:700px)").matches)ta.focus()}
function closeThread(){st.pushed=false;leave();st.un=null;var m=$("mp");if(m)m.classList.remove("has-t");placeholder();drawList()}
function bc(ev){try{if(st.tch)st.tch.send({type:"broadcast",event:ev,payload:{u:me.id}})}catch(x){}}
function typing(){st.typing=true;subline();clearTimeout(st.typTO);st.typTO=setTimeout(function(){st.typing=false;subline()},3500)}
function drawHead(){var t=st.th,h=$("mHead");if(!h)return;
  h.innerHTML='<button class="ico-btn mp-back" data-x="back" type="button" aria-label="'+esc(tr("ms_back"))+'">'+ic("back")+'</button>'+
   '<a class="ms-who" href="profil?u='+t.other_id+'">'+av(t)+'<span class="mp-wn"><b>'+esc(nm(t))+vb(t)+'</b><small id="mSub"></small></span></a>'+
   '<button class="ico-btn" data-x="tmenu" type="button" aria-label="'+esc(tr("ms_more"))+'">'+ic("more")+'</button>';
  var dsb=$("mDis");if(dsb)dsb.innerHTML=t.disappear_s>0?'<button type="button" class="ms-dis" data-x="dis">'+ic("clock")+'<span>'+esc(tr("ms_dis_on",{t:tr("ms_dis_"+t.disappear_s)}))+'</span></button>':"";
  var r=$("mReq"),inc=isReq(t);
  if(r)r.innerHTML=inc?'<div class="ms-req">'+esc(tr("ms_req_in"))+' <button class="btn sm" data-x="acc" type="button">'+esc(tr("ms_acc"))+'</button> <button class="btn ghost sm" data-x="blk" type="button">'+esc(tr("ms_block"))+'</button></div>':"";
  subline()}
function seenTxt(ts){var d=new Date(ts),n=new Date(),y=new Date(n);y.setDate(n.getDate()-1);
  if(d.toDateString()===n.toDateString())return tr("ms_seen_today",{t:hm(ts)});if(d.toDateString()===y.toDateString())return tr("ms_seen_yday",{t:hm(ts)});
  try{return tr("ms_seen_on",{t:d.toLocaleDateString(loc(),{day:"2-digit",month:"short"})})}catch(e){return""}}
function presTxt(t){return t.peer_online?tr("ms_online"):t.peer_seen?seenTxt(t.peer_seen):""}
function subline(){var s=$("mSub"),t=st.th;if(!s||!t)return;var p=!st.typing&&t.status==="accepted"&&!t.blocked?presTxt(t):"";
  s.textContent=st.typing?tr("ms_typing"):t.status==="request"?(t.started_by===me.id?tr("ms_wait_s"):tr("ms_req_s")):p;s.classList.toggle("ty",st.typing||(!!p&&!!t.peer_online))}
/* Status online: ping tiap 45 dtk saat halaman terlihat; status lawan bicara dimuat bersama kotak masuk dan disegarkan tiap 40 dtk selama chat terbuka. Gagal = diam (SQL v4 belum dijalankan). */
function ping(){if(!me)return;
  /* semua tab berbagi satu denyut: tab mana pun (juga tab latar) boleh mengirim, tapi tidak berlipat ganda */
  try{var k="gwm_ping_"+me.id,n=Date.now();if(n-(+localStorage.getItem(k)||0)<30000)return;localStorage.setItem(k,String(n))}catch(e){}
  try{sb.rpc("chat_ping").then(function(){},function(){})}catch(e){}}
function markDlv(){clearTimeout(st.dlvT);st.dlvT=setTimeout(function(){st.dlvAt=Date.now();try{sb.rpc("chat_mark_delivered").then(function(){},function(){})}catch(e){}},300)}
function peerPoll(){var t=st.th;if(!t||t.status!=="accepted"||t.blocked)return;var id=t.thread_id;
  sb.rpc("chat_peer_status",{p_user:t.other_id}).then(function(r){if(r.error||!st.th||st.th.thread_id!==id)return;var x=r.data&&r.data[0];
    st.th.peer_online=x?!!x.online:null;st.th.peer_seen=x?x.last_seen:null;var it=st.inbox.filter(function(y){return y.thread_id===id})[0];if(it){it.peer_online=st.th.peer_online;it.peer_seen=st.th.peer_seen}subline()},function(){})}
function togglePres(){var on=!st.pShow;sb.rpc("chat_presence_set",{p_show:on}).then(function(r){if(r.error)return toast(window.IB_ErrText?IB_ErrText(r.error):r.error.message);st.pShow=on;toast(tr(on?"ms_pres_on":"ms_pres_off"));loadInbox()})}
function drawComp(){var c=$("mComp"),t=st.th;if(!c||!t)return;var ok=t.status==="accepted",old=document.getElementById("mTxt"),v=old?old.value:(function(){try{return sessionStorage.getItem("gwm_draft_"+t.thread_id)||""}catch(e){return""}})();
  if(t.blocked){c.innerHTML='<p class="ms-note">'+esc(tr("ms_blocked"))+'</p>';return}
  c.innerHTML='<div class="ms-rp" id="mRp" hidden></div><p class="ms-hint" id="mHint">'+(ok?"":esc(t.started_by===me.id?tr("ms_wait"):tr("ms_acc_hint")))+'</p>'+
   '<div class="mp-emo" id="mEmo" hidden>'+EMO.map(function(e){return'<button type="button" data-x="ins" data-e="'+e+'">'+e+'</button>'}).join("")+'</div>'+
   '<div class="ms-bar"><div class="ms-in"><button class="ico-btn" data-x="emo" type="button" aria-label="'+esc(tr("ms_emoji"))+'">'+ic("smile")+'</button>'+
   '<textarea id="mTxt" rows="1" maxlength="1000" enterkeyhint="send" placeholder="'+esc(tr("ms_ph"))+'"></textarea>'+
   '<button class="ico-btn" data-x="img" type="button" aria-label="'+esc(tr("ms_img"))+'"'+(ok?"":" disabled")+'>'+ic("img")+'</button><input id="mFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden></div>'+
   '<button class="ico-btn mp-mic" id="mMic" data-x="mic" type="button" aria-label="'+esc(tr("ms_vn"))+'"'+(ok?"":" disabled")+'>'+ic("mic")+'</button>'+
   '<button class="btn mp-send" id="mSend" data-x="send" type="button" aria-label="'+esc(tr("ms_send_btn"))+'">'+ic("send")+'</button></div><small class="mp-cnt" id="mCnt" hidden></small>';
  var ta=$("mTxt");ta.value=v;grow(ta);paintReply()}
function grow(ta){ta.style.height="auto";ta.style.height=Math.min(ta.scrollHeight,120)+"px";var n=ta.value.length,c=$("mCnt"),s=$("mSend");
  if(c){c.hidden=n<800;c.textContent=n+"/1000"}var has=!!ta.value.trim();if(s)s.classList.toggle("idle",!has);var bar=ta.closest(".ms-bar");if(bar)bar.classList.toggle("tx",has)}
function draft(){var ta=$("mTxt");if(!ta||!st.th)return;if(hasLock(st.th.thread_id))return;try{if(ta.value)sessionStorage.setItem("gwm_draft_"+st.th.thread_id,ta.value);else sessionStorage.removeItem("gwm_draft_"+st.th.thread_id)}catch(e){}}
function setReply(m){st.reply=m;paintReply();var ta=$("mTxt");if(ta)ta.focus()}
function paintReply(){var r=$("mRp");if(!r)return;if(!st.reply){r.hidden=true;r.innerHTML="";return}
  r.hidden=false;r.innerHTML='<div>'+ic("reply")+'<span><b>'+esc(st.reply.sender_id===me.id?tr("ms_you"):nm(st.th))+'</b><small>'+esc(snip(st.reply))+'</small></span></div><button class="ico-btn" data-x="rpx" type="button" aria-label="'+esc(tr("k_cancel"))+'">'+ic("x")+'</button>'}
function body(m){if(m.kind==="text")return'<span class="ms-t">'+esc(m.body).replace(/\n/g,"<br>")+'</span>';
  return m.kind==="image"?'<img class="ms-img" data-p="'+esc(m.file_path)+'" alt="'+esc(tr("ms_img"))+'" tabindex="0">':'<audio controls preload="none" data-p="'+esc(m.file_path)+'"></audio><small> '+mmss(m.duration_s||0)+'</small>'}
function quote(m){if(!m.reply_to)return"";var p=st.ms[m.reply_to];
  if(!p)return'<div class="ms-q gone">'+esc(tr("ms_gone_reply"))+'</div>';
  return'<button type="button" class="ms-q" data-x="jump" data-m="'+p.id+'"><b>'+esc(p.sender_id===me.id?tr("ms_you"):nm(st.th))+'</b><span>'+esc(snip(p))+'</span></button>'}
function tkTxt(rd,dl){return rd||dl?"✓✓":"✓"}
function tkTitle(rd,dl){return tr(rd?"ms_tk_read":dl?"ms_tk_dlv":"ms_tk_sent")}
function tick(d,m){var t=d.querySelector(".mtk");if(t){var rd=!!m.read_at,dl=!!m.delivered_at;t.textContent=tkTxt(rd,dl);t.classList.toggle("rd",rd);t.title=tkTitle(rd,dl)}}
function mkNode(m){var mine=m.sender_id===me.id,d=document.createElement("div");
  d.className="ms-b"+(mine?" me":"");d.dataset.exp=expAt(m);d.dataset.id=m.id;d.dataset.s=m.sender_id;d.dataset.ts=new Date(m.created_at).getTime();
  d.innerHTML=quote(m)+body(m)+'<span class="ms-rx"></span><small class="ms-m"><span class="lf"></span><time>'+esc(hm(m.created_at))+'</time>'+(mine?'<span class="mtk'+(m.read_at?" rd":"")+'" title="'+esc(tkTitle(!!m.read_at,!!m.delivered_at))+'">'+tkTxt(!!m.read_at,!!m.delivered_at)+'</span>':"")+'</small>'+
   '<button class="ms-more" data-x="mm" data-m="'+m.id+'" type="button" aria-label="'+esc(tr("ms_more"))+'">'+ic("more")+'</button>';
  var f=d.querySelector("[data-p]");if(f)sb.storage.from("chat").createSignedUrl(f.dataset.p,600).then(function(s){if(s.data)f.src=s.data.signedUrl});
  var im=d.querySelector(".ms-img");if(im)im.addEventListener("load",function(){if(st.stick)scrollBottom()});
  return d}
function fixGroups(){var it=$("mItems");if(!it)return;var p=null;[].forEach.call(it.children,function(d){
  if(!d.dataset.id&&!d.dataset.cid){p=null;return}
  d.classList.toggle("gp",!!(p&&p.dataset.s===d.dataset.s&&+d.dataset.ts-+p.dataset.ts<120000));p=d})}
function dropNode(id){var d=st.nodes[id];if(!d)return;d.remove();delete st.nodes[id];delete st.ms[id];
  [].forEach.call(root.querySelectorAll('.ms-q[data-m="'+id+'"]'),function(q){var g=document.createElement("div");g.className="ms-q gone";g.textContent=tr("ms_gone_reply");q.replaceWith(g)});
  if(st.reply&&st.reply.id===id){st.reply=null;paintReply()}fixGroups()}
function scrollBottom(){var L=$("mList");if(L){L.scrollTop=L.scrollHeight;st.stick=true;var n=$("mNew");if(n)n.hidden=true}}
function rxApply(rows){var by={};rows.forEach(function(r){(by[r.message_id]=by[r.message_id]||[]).push(r)});
  Object.keys(st.nodes).forEach(function(id){var el=st.nodes[id].querySelector(".ms-rx");if(!el)return;
    el.innerHTML=(by[id]||[]).map(function(r){return'<button type="button" class="rx'+(r.mine?" mine":"")+'" data-x="rx" data-m="'+id+'" data-e="'+esc(r.emoji)+'">'+esc(r.emoji)+(r.n>1?' <i>'+r.n+'</i>':"")+'</button>'}).join("")})}
function place(d){var it=$("mItems"),o=it.querySelector(".ms-b.out");if(o)it.insertBefore(d,o);else it.appendChild(d)}
/* Satu pesan masuk/berubah (dari Realtime atau hasil kirim). Mengembalikan true bila node baru dipasang. */
function ingest1(m){var items=$("mItems");if(!items||!st.th||m.thread_id!==st.th.thread_id||lk(m.thread_id))return false;
  var mine=m.sender_id===me.id;st.ms[m.id]=m;takeOut(m);
  if(st.nodes[m.id]){tick(st.nodes[m.id],m);return false}
  var d=mkNode(m);place(d);st.nodes[m.id]=d;fixGroups();left();
  if(mine||st.stick)scrollBottom();else{var n=$("mNew");if(n)n.hidden=false}
  if(!mine){st.typing=false;subline();if(!document.hidden)markRead()}
  return true}
function markRead(){clearTimeout(st.mrT);st.mrT=setTimeout(function(){var id=st.th&&st.th.thread_id;if(!id||lk(id))return;sb.rpc("chat_mark_read",{p_thread:id}).then(function(){loadInbox();xsend()})},250)}
function loadRx(){var th=st.th;if(!th||lk(th.thread_id))return;var id=th.thread_id;
  sb.rpc("chat_reactions_of",{p_thread:id}).then(function(r){if(st.th&&st.th.thread_id===id&&r.data)rxApply(r.data)})}
function loadThread(){var th=st.th;if(!th||lk(th.thread_id))return;var id=th.thread_id,g=st.gen;
  Promise.all([sb.from("chat_messages").select("*").eq("thread_id",id).order("created_at").limit(200),sb.rpc("chat_reactions_of",{p_thread:id})]).then(function(a){
    if(!st.th||st.th.thread_id!==id||g!==st.gen||lk(id))return;var r=a[0];if(r.error||!r.data)return;var items=$("mItems");if(!items)return;
    st.lastSync=Date.now();
    var seen={};r.data.forEach(function(m){seen[m.id]=1});Object.keys(st.nodes).forEach(function(k){if(!seen[k])dropNode(k)});
    var fresh=0,other=false,unread=false,firstUn=null,nUn=0;
    r.data.forEach(function(m){var mine=m.sender_id===me.id;if(!mine&&!m.read_at){unread=true;nUn++;if(!firstUn)firstUn=m.id}st.ms[m.id]=m;
      if(st.nodes[m.id]){tick(st.nodes[m.id],m);return}
      takeOut(m);var d=mkNode(m);place(d);st.nodes[m.id]=d;fresh++;if(!mine)other=true});
    if(!st.divDone){st.divDone=true;if(firstUn&&st.nodes[firstUn]){var dv=document.createElement("div");dv.className="ms-div";dv.id="mDiv";dv.innerHTML="<span>"+esc(tr("ms_unread_div",{n:nUn}))+"</span>";items.insertBefore(dv,st.nodes[firstUn])}}
    fixGroups();rxApply(a[1]&&a[1].data||[]);left();
    if(fresh){if(st.stick||!other)scrollBottom();else{var n=$("mNew");if(n)n.hidden=false}}
    if(unread&&!document.hidden)sb.rpc("chat_mark_read",{p_thread:id}).then(function(){loadInbox()});else if(fresh)loadInbox()})}
function left(){var it=$("mItems");if(!it)return;var now=Date.now();
  Object.keys(st.nodes).forEach(function(id){var d=st.nodes[id],s=(+d.dataset.exp-now)/1000;if(s<=0){dropNode(id);return}var l=d.querySelector(".lf");if(l)l.textContent=isFinite(s)?tr("ms_left",{t:ldur(s)})+" · ":""});
  var g=$("mGone");if(g)g.hidden=!!Object.keys(st.nodes).length||!!it.querySelector(".ms-b.out")}
/* ---------- Kirim (optimistis + kirim ulang) ---------- */
/* Pesan tampil langsung sebagai gelembung "mengirim". Bila gagal, gelembung tetap ada dengan tombol Kirim ulang / Ubah / Hapus.
   client_id dikirim ke server sehingga kirim ulang tidak membuat pesan dobel (supabase/schema_pesan_v3.sql). Teks yang gagal juga disimpan
   di perangkat (localStorage) 1 jam supaya tidak hilang walau halaman ditutup; lampiran hanya di memori. */
function outKey(){return"gwm_out_"+me.id}
function persistOut(){var a=[];Object.keys(st.out).forEach(function(k){var o=st.out[k];if(o.kind==="text"&&o.state!=="sent"&&!hasLock(o.tid))a.push({cid:o.cid,tid:o.tid,body:o.body,reply:o.reply,ts:o.ts})});lss(outKey(),a.length?a:null)}
function loadOut(){var a=lsg(outKey())||[],now=Date.now();a.forEach(function(x){if(x&&x.cid&&x.body&&now-x.ts<3600000&&!st.out[x.cid])st.out[x.cid]={cid:x.cid,tid:x.tid,kind:"text",body:x.body,reply:x.reply||null,ts:x.ts,state:"failed",err:"",net:true}});persistOut()}
function restoreOut(tid){Object.keys(st.out).forEach(function(k){if(st.out[k].tid===tid)paintOut(st.out[k])})}
function outHtml(o){var b;
  if(o.kind==="text")b='<span class="ms-t">'+esc(o.body).replace(/\n/g,"<br>")+'</span>';
  else if(o.kind==="image")b='<img class="ms-img" src="'+esc(o.url)+'" alt="'+esc(tr("ms_img"))+'">';
  else b='<audio controls preload="none" src="'+esc(o.url)+'"></audio><small> '+mmss(o.dur||0)+'</small>';
  var f=o.state==="failed"?'<div class="ms-fail" role="alert"><span>'+ic("warn")+esc(o.err||tr("ms_failed"))+'</span><span class="ms-fa">'+
      '<button type="button" class="btn sm" data-x="retry" data-c="'+o.cid+'">'+ic("retry")+esc(tr("ms_retry"))+'</button>'+
      (o.kind==="text"&&!o.net?'<button type="button" class="btn ghost sm" data-x="oedit" data-c="'+o.cid+'">'+esc(tr("ms_edit"))+'</button>':"")+
      '<button type="button" class="btn ghost sm" data-x="odel" data-c="'+o.cid+'">'+esc(tr("ms_discard"))+'</button></span></div>'
    :'<small class="ms-m"><span class="ob">'+ic("clock")+esc(tr("ms_sending"))+'</span></small>';
  return b+f}
function paintOut(o){var items=$("mItems");if(!items||!st.th||st.th.thread_id!==o.tid)return;
  var d=items.querySelector('.ms-b.out[data-cid="'+o.cid+'"]');
  if(!d){d=document.createElement("div");d.dataset.cid=o.cid;d.dataset.s=me.id;d.dataset.ts=o.ts;items.appendChild(d)}
  d.className="ms-b me out"+(o.state==="failed"?" bad":"");d.innerHTML=outHtml(o);fixGroups();
  var g=$("mGone");if(g)g.hidden=true;if(st.stick)scrollBottom()}
function rmOut(o){var d=document.querySelector('.ms-b.out[data-cid="'+o.cid+'"]');if(d)d.remove();if(o.url){try{URL.revokeObjectURL(o.url)}catch(e){}}delete st.out[o.cid];persistOut();fixGroups();left()}
function takeOut(m){var o=m.client_id&&st.out[m.client_id];if(o)rmOut(o)}
function isNet(e){var m=e&&e.message||"";return !navigator.onLine||/fetch|network|load failed|timeout|offline|aborted/i.test(m)}
function mkOut(o){o.cid=uid();o.tid=st.th.thread_id;o.reply=st.reply?st.reply.id:null;o.ts=Date.now();o.state="sending";o.err="";o.net=false;
  if(o.blob){o.url=URL.createObjectURL(o.blob);o.path=o.tid+"/"+me.id+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+EXT[o.mime]}
  st.out[o.cid]=o;return o}
function deliver(o){o.state="sending";o.err="";paintOut(o);
  var up=o.kind==="text"||o.up?Promise.resolve():sb.storage.from("chat").upload(o.path,o.blob,{contentType:o.mime,upsert:false}).then(function(u){
      if(u.error&&!/already exists|duplicate/i.test(u.error.message||""))throw u.error;o.up=true});
  up.then(function(){return sb.rpc("chat_send",{p_thread:o.tid,p_kind:o.kind,p_body:o.kind==="text"?o.body:null,p_path:o.kind==="text"?null:o.path,
      p_size:o.blob?o.blob.size:null,p_dur:o.dur||null,p_reply:o.reply||null,p_client:o.cid})})
   .then(function(r){if(r.error)throw r.error;sent(o,r.data)})
   .catch(function(e){if(st.out[o.cid]!==o)return;var m=e&&e.message||"";o.state="failed";o.net=isNet(e);if(!o.net&&o.up&&o.path){sb.storage.from("chat").remove([o.path]);o.up=false}
     o.err=/schema cache|p_client/i.test(m)?tr("ms_sql"):o.net?tr("ms_failed_net"):(window.IB_ErrText&&e?IB_ErrText(e):m)||tr("ms_failed");
     persistOut();paintOut(o)})}
function sent(o,id){o.id=id;o.state="sent";
  if(st.th&&st.th.thread_id===o.tid&&st.th.status==="request"&&st.th.started_by===me.id)toast(tr("ms_sent_req"));
  sb.from("chat_messages").select("*").eq("id",id).maybeSingle().then(function(r){if(r.data)ingest1(r.data);rmOut(o);loadInbox();xsend()},function(){rmOut(o);loadInbox();xsend()})}
function addOut(o){persistOut();paintOut(o);scrollBottom()}
function send(){var t=$("mTxt");if(!t||!st.th||st.th.blocked)return;var v=t.value.trim();if(!v)return;
  if(window.IB_WordFilter){var wf=IB_WordFilter.enforce(v,{userId:me&&me.id,userLabel:(me&&(me.user_metadata&&me.user_metadata.full_name||me.email))||"Anggota",context:"chat_message"});if(!wf.ok)return toast(wf.message)}
  var o=mkOut({kind:"text",body:v});t.value="";grow(t);draft();st.reply=null;paintReply();addOut(o);deliver(o)}
function sendFile(kind,blob,mime,dur){if(!st.th||st.th.status!=="accepted")return toast(tr("ms_acc_hint"));
  if(blob.size>MAX)return toast(tr("ms_big"));if(!EXT[mime])return toast(tr("ms_type"));
  var o=mkOut({kind:kind,blob:blob,mime:mime,dur:dur||0});st.reply=null;paintReply();addOut(o);deliver(o)}
function retryOut(c){var o=st.out[c];if(o&&o.state==="failed")deliver(o)}
function discardOut(c){var o=st.out[c];if(!o)return;if(o.up&&o.path)sb.storage.from("chat").remove([o.path]);rmOut(o)}
function editOut(c){var o=st.out[c],t=$("mTxt");if(!o||!t)return;rmOut(o);t.value=o.body;grow(t);draft();t.focus()}
window.addEventListener("online",function(){Object.keys(st.out).forEach(function(k){var o=st.out[k];if(o.state==="failed"&&o.net)deliver(o)})});
/* Foto: kecilkan dulu bila besar (maks. 1600 px), lalu pratinjau sebelum dikirim. */
function shrink(f){return new Promise(function(res){
  if(f.size<900*1024||f.type==="image/gif"||!window.createImageBitmap)return res(f);
  createImageBitmap(f).then(function(bm){var k=Math.min(1,1600/Math.max(bm.width,bm.height)),c=document.createElement("canvas"),x;c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);
    x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(bm,0,0,c.width,c.height);if(bm.close)bm.close();
    c.toBlob(function(b){res(b&&b.size<f.size?b:f)},"image/jpeg",.82)},function(){res(f)})})}
function sizeTxt(n){return n>=1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB"}
function preview(o){return new Promise(function(res){var u=URL.createObjectURL(o.blob),d=document.createElement("dialog"),img=o.kind==="image";d.className="aqd mp-pv";
  d.innerHTML='<form method="dialog" class="aqf"><h3>'+esc(tr(img?"ms_pv_img":"ms_pv_vn"))+'</h3>'+
    (img?'<img class="mp-pvi" alt="" src="'+u+'">':'<audio class="mp-pva" controls src="'+u+'"></audio><p class="meta">'+esc(tr("ms_pv_len",{t:mmss(o.dur||0)}))+'</p>')+
    '<p class="meta">'+esc(sizeTxt(o.blob.size))+'</p><div class="row"><button class="btn ghost sm" value="no" formnovalidate>'+esc(tr(img?"k_cancel":"ms_discard"))+'</button><button class="btn pri sm" value="ok">'+esc(tr("ms_send_btn"))+'</button></div></form>';
  document.body.appendChild(d);d.addEventListener("close",function(){var ok=d.returnValue==="ok";try{URL.revokeObjectURL(u)}catch(e){}d.remove();res(ok)});d.showModal()})}
function pickImage(f){if(!st.th||st.th.status!=="accepted")return toast(tr("ms_acc_hint"));if(!/^image\/(jpeg|png|webp|gif)$/.test(f.type))return toast(tr("ms_type"));
  var tid=st.th.thread_id;shrink(f).then(function(b){if(b.size>MAX)return toast(tr("ms_big"));var mt=b.type||f.type;
    return preview({kind:"image",blob:b,mime:mt}).then(function(ok){if(ok&&st.th&&st.th.thread_id===tid)sendFile("image",b,mt)})})}
function mic(){var b=$("mMic");if(st.rec){st.rec.stop();return}
  if(!navigator.mediaDevices||!window.MediaRecorder)return toast(tr("ms_mic_deny"));
  navigator.mediaDevices.getUserMedia({audio:true}).then(function(s){
    var mt=["audio/webm","audio/ogg","audio/mp4"].filter(function(x){return MediaRecorder.isTypeSupported(x)})[0]||"",ck=[],t0=Date.now(),iv,rec,tid=st.th&&st.th.thread_id;
    rec=st.rec=new MediaRecorder(s,mt?{mimeType:mt,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000});
    rec.ondataavailable=function(e){if(e.data.size)ck.push(e.data)};
    rec.onstop=function(){clearInterval(iv);s.getTracks().forEach(function(x){x.stop()});var d=Math.min(Math.round((Date.now()-t0)/1000),120),type=(rec.mimeType||mt||"audio/webm").split(";")[0];st.rec=null;
      var mb=$("mMic");if(mb){mb.innerHTML=ic("mic");mb.classList.remove("rec")}if(d<1||!st.th||st.th.thread_id!==tid)return;
      var blob=new Blob(ck,{type:type});preview({kind:"voice",blob:blob,mime:type,dur:d}).then(function(ok){if(ok&&st.th&&st.th.thread_id===tid)sendFile("voice",blob,type,d)})};
    rec.start();if(b)b.classList.add("rec");iv=setInterval(function(){var d=(Date.now()-t0)/1000,mb=$("mMic");if(mb)mb.textContent="⏹ "+mmss(d);if(d>=120)rec.stop()},250)
  }).catch(function(){toast(tr("ms_mic_deny"))})}
/* ---------- Aksi ---------- */
function pref(tid,o,done){var a={p_thread:tid};Object.keys(o).forEach(function(k){a[k]=o[k]});
  sb.rpc("chat_pref",a).then(function(r){if(r.error)return toast(r.error.message);loadInbox(done)})}
function prefItems(t){return[
  {ic:"pin",t:t.pinned?tr("ms_unpin"):tr("ms_pin"),fn:function(){pref(t.thread_id,{p_pinned:!t.pinned})}},
  {ic:"mute",t:t.muted?tr("ms_unmute"):tr("ms_mute"),fn:function(){pref(t.thread_id,{p_muted:!t.muted})}},
  {ic:"arch",t:t.archived?tr("ms_unarch"):tr("ms_arch"),fn:function(){pref(t.thread_id,{p_archived:!t.archived},function(){if(!t.archived&&st.th&&st.th.thread_id===t.thread_id&&matchMedia("(max-width:699px)").matches){setURL(null,"replace");closeThread()}})}}]}
function disDlg(t){var d=document.createElement("dialog"),cur=t.disappear_s||0,opts=[0,600,3600,86400,604800];d.className="aqd mp-dis";
  d.innerHTML='<form method="dialog" class="aqf"><h3>'+esc(tr("ms_dis_t"))+'</h3><p>'+esc(tr("ms_dis_p"))+'</p>'+
   opts.map(function(v){return'<label class="mp-ck"><input type="radio" name="s" value="'+v+'"'+(v===cur?" checked":"")+'> <span>'+esc(tr("ms_dis_"+v))+'</span></label>'}).join("")+
   '<div class="row"><button class="btn ghost sm" value="no" formnovalidate>'+esc(tr("k_cancel")||"Batal")+'</button><button class="btn pri sm" value="ok">'+esc(tr("lk_save")||"Simpan")+'</button></div></form>';
  document.body.appendChild(d);
  d.addEventListener("close",function(){var ok=d.returnValue==="ok",c=d.querySelector("input:checked"),v=c?+c.value:cur;d.remove();if(!ok||v===cur)return;
    sb.rpc("chat_set_disappear",{p_thread:t.thread_id,p_secs:v}).then(function(r){if(r.error)return toast(window.IB_ErrText?IB_ErrText(r.error):r.error.message);
      toast(tr("ms_dis_ok"));bc("dis");loadInbox()})});
  d.showModal()}
function blockFlow(t){var go=t.blocked?Promise.resolve(true):askDlg({title:tr("ms_block"),text:tr("ms_sure_block"),ok:tr("ms_block")});
  go.then(function(ok){if(!ok)return;sb.rpc("chat_block",{p_user:t.other_id,p_on:!t.blocked}).then(function(r){if(r.error)return toast(r.error.message);loadInbox()})})}
function msgMenu(btn,m){var mine=m.sender_id===me.id,it=[{ic:"reply",t:tr("ms_reply"),fn:function(){setReply(m)}}];
  if(m.kind==="text")it.push({ic:"copy",t:tr("ms_copy"),fn:function(){var done=function(){toast(tr("ms_copied"))};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(m.body).then(done,function(){toast(tr("ms_err"))});else toast(tr("ms_err"))}});
  if(mine)it.push({ic:"trash",t:tr("ms_unsend"),danger:true,fn:function(){askDlg({title:tr("ms_unsend"),text:tr("ms_unsend_q"),ok:tr("ms_unsend")}).then(function(ok){if(!ok)return;
    sb.rpc("chat_unsend",{p_msg:m.id}).then(function(r){if(r.error)return toast(r.error.message);dropNode(m.id);bc("uns");loadInbox()})})}});
  else it.push({ic:"flag",t:tr("ms_rep"),danger:true,fn:function(){askDlg({title:tr("ms_rep"),text:tr("ms_rep_p"),input:true,ph:tr("ms_rep_p"),ok:tr("k_send")||"Kirim"}).then(function(why){if(why===null)return;
    sb.rpc("chat_report",{p_msg:m.id,p_reason:why}).then(function(r){toast(r.error?r.error.message:tr("ms_rep_ok"))})})}});
  pop(btn,it,function(e){react(m.id,e)})}
function react(mid,e){sb.rpc("chat_react",{p_msg:mid,p_emoji:e}).then(function(r){if(r.error)return toast(r.error.message);loadRx();bc("rx")})}
function lightbox(src){var d=document.createElement("dialog");d.className="mp-lb";d.innerHTML='<img alt="" src="'+esc(src)+'"><button type="button" class="ico-btn" aria-label="'+esc(tr("ms_close"))+'">'+ic("x")+'</button>';
  d.addEventListener("click",function(){d.close()});d.addEventListener("close",function(){d.remove()});document.body.appendChild(d);d.showModal()}
function newDlg(){var d=document.createElement("dialog");d.className="aqd mp-find";
  d.innerHTML='<div class="aqf"><h3>'+esc(tr("ms_new"))+'</h3><label class="mp-sr">'+ic("srch")+'<input type="search" autocomplete="off" placeholder="'+esc(tr("ms_find_ph"))+'" aria-label="'+esc(tr("ms_find_ph"))+'"></label><div class="mp-fr"><p class="meta">'+esc(tr("ms_find_min"))+'</p></div><div class="row"><button type="button" class="btn ghost sm" data-c="1">'+esc(tr("k_cancel"))+'</button></div></div>';
  document.body.appendChild(d);var inp=d.querySelector("input"),box=d.querySelector(".mp-fr"),tm,seq=0;
  d.addEventListener("close",function(){d.remove()});d.addEventListener("keydown",function(ev){if(ev.key==="Escape"){ev.preventDefault();d.close()}});
  d.addEventListener("click",function(ev){if(ev.target.closest("[data-c]")||ev.target===d)return d.close();var b=ev.target.closest("[data-u]");if(b){d.close();openWith(b.dataset.u)}});
  inp.addEventListener("input",function(){clearTimeout(tm);var v=inp.value.trim();
    if(v.length<2){box.innerHTML='<p class="meta">'+esc(tr("ms_find_min"))+'</p>';return}
    tm=setTimeout(function(){var n=++seq;sb.rpc("chat_find_users",{p_q:v}).then(function(r){if(n!==seq)return;
      if(r.error){box.innerHTML='<p class="meta">'+esc(r.error.message)+'</p>';return}
      box.innerHTML=(r.data||[]).length?r.data.map(function(u){return'<button type="button" class="mp-row" data-u="'+u.id+'">'+av(u)+'<span class="mp-rb"><span class="mp-rt"><b>'+esc(nm(u))+(u.verified?" ✓":"")+'</b></span></span></button>'}).join(""):'<p class="meta">'+esc(tr("ms_find_none"))+'</p>'})},250)});
  d.showModal();inp.focus()}
function openWith(u){sb.rpc("chat_open",{p_other:u}).then(function(r){
  if(r.error){toast(window.IB_ErrText?IB_ErrText(r.error):r.error.message);return}
  var id=r.data;loadInbox(function(){openThread(id,Q.get("u")&&!st.th?"replace":"push")})})}
/* ---------- Kunci chat ---------- */
/* PIN / sandi / sidik jari per percakapan. Disimpan di PERANGKAT ini (localStorage, PBKDF2-SHA256 + garam acak), bukan di server.
   Chat terkunci: isi dan pratinjau disembunyikan, tidak ikut pencarian isi, tidak dimuat dari server sampai dibuka.
   Terkunci lagi saat chat ditutup, halaman dimuat ulang, tab disembunyikan > 30 dtk, atau diam > 5 menit. */
function lkKey(){return"gwm_lock_"+me.id}
function lkMap(){return st.lm||(st.lm=lsg(lkKey())||{})}
function lkSave(tid,v){var m=lkMap();if(v)m[tid]=v;else delete m[tid];lss(lkKey(),Object.keys(m).length?m:null)}
function hasLock(tid){return !!(me&&lkMap()[tid])}
function lk(tid){return hasLock(tid)&&st.un!==tid}
function canLock(){return !!(window.crypto&&crypto.subtle&&window.TextEncoder)}
function b64(buf){var s="";new Uint8Array(buf).forEach(function(c){s+=String.fromCharCode(c)});return btoa(s)}
function unb64(s){var b=atob(s),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
function kdf(secret,salt){return crypto.subtle.importKey("raw",new TextEncoder().encode(secret),"PBKDF2",false,["deriveBits"]).then(function(k){
  return crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:salt,iterations:150000},k,256)}).then(b64)}
function same(a,b){if(a.length!==b.length)return false;var d=0;for(var i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
function lkFk(tid){return"gwm_lockf_"+me.id+"_"+tid}
function lkWait(tid){var f=lsg(lkFk(tid));return f&&f.u>Date.now()?Math.ceil((f.u-Date.now())/1000):0}
function lkBump(tid){var f=lsg(lkFk(tid))||{n:0,u:0};f.n++;if(f.n>=5)f.u=Date.now()+Math.min(900,30*Math.pow(2,f.n-5))*1000;lss(lkFk(tid),f);return lkWait(tid)}
/* Hasil: {ok:true} | {ok:false,wait:detik} (wait>0 = terkunci sementara karena terlalu banyak salah) */
function attempt(tid,secret){var w=lkWait(tid),L=lkMap()[tid];if(w)return Promise.resolve({ok:false,wait:w});if(!L)return Promise.resolve({ok:true});
  return kdf(secret,unb64(L.s)).then(function(h){if(same(h,L.h)){lss(lkFk(tid),null);return{ok:true}}return{ok:false,wait:lkBump(tid)}})}
function bioAvail(){return window.PublicKeyCredential&&PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable&&navigator.credentials&&canLock()?
  PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(function(){return false}):Promise.resolve(false)}
function bioMake(tid){return navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:"GoWithDME",id:location.hostname},
  user:{id:new TextEncoder().encode(tid),name:(me.email||me.id).slice(0,60),displayName:"GoWithDME"},pubKeyCredParams:[{type:"public-key",alg:-7},{type:"public-key",alg:-257}],
  authenticatorSelection:{authenticatorAttachment:"platform",userVerification:"required",residentKey:"discouraged"},timeout:60000,attestation:"none"}}).then(function(c){return b64(c.rawId)})}
function bioGet(id){return navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rpId:location.hostname,
  allowCredentials:[{type:"public-key",id:unb64(id)}],userVerification:"required",timeout:60000}}).then(function(){return true},function(){return false})}
function relock(){var id=st.un;if(!id)return;st.un=null;if(st.th&&st.th.thread_id===id)openThread(id,null)}
function idleChk(){if(st.un&&Date.now()-st.act>300000)relock()}
function waitTxt(w){return tr("lk_wait",{s:w})}
function lockScreen(t){var L=lkMap()[t.thread_id],pin=L.k==="pin",m=$("mpMain");if(!m)return;
  m.innerHTML='<div class="ms-h"><button class="ico-btn mp-back" data-x="back" type="button" aria-label="'+esc(tr("ms_back"))+'">'+ic("back")+'</button>'+
   '<span class="ms-who">'+av(t)+'<span class="mp-wn"><b>'+esc(nm(t))+'</b><small>'+esc(tr("lk_row"))+'</small></span></span></div>'+
   '<form class="mp-lk" id="lkF" novalidate><span class="mp-lki">'+ic("lock")+'</span><h2>'+esc(tr("lk_title"))+'</h2><p>'+esc(tr(pin?"lk_hint_pin":"lk_hint_pw",{n:nm(t)}))+'</p>'+
   '<input id="lkIn" type="password" '+(pin?'inputmode="numeric" pattern="[0-9]*" maxlength="6"':'maxlength="64"')+' autocomplete="off" aria-label="'+esc(tr(pin?"lk_pin":"lk_pw"))+'" placeholder="'+esc(tr(pin?"lk_pin":"lk_pw"))+'">'+
   '<p class="mp-lke" id="lkE" role="alert"></p>'+
   '<div class="row"><button class="btn pri" type="submit">'+esc(tr("lk_open"))+'</button>'+(L.bio?'<button type="button" class="btn ghost" data-x="lkbio">'+ic("fp")+esc(tr("lk_bio_btn"))+'</button>':"")+'</div>'+
   '<button type="button" class="mp-lkf" data-x="lkforgot">'+esc(tr("lk_forgot"))+'</button></form>';
  var w=lkWait(t.thread_id);if(w)$("lkE").textContent=waitTxt(w);
  var i=$("lkIn");if(i&&!(L.bio&&matchMedia("(pointer:coarse)").matches))i.focus();
  if(L.bio)setTimeout(function(){if(st.th&&st.th.thread_id===t.thread_id&&$("lkF")&&!document.hidden)bioUnlock(true)},250)}
function unlocked(tid){st.un=tid;st.act=Date.now();openThread(tid,null)}
function pwUnlock(){var t=st.th,i=$("lkIn"),e=$("lkE");if(!t||!i)return;var v=i.value;if(!v)return;
  attempt(t.thread_id,v).then(function(r){if(!st.th||st.th.thread_id!==t.thread_id||!$("lkF"))return;
    if(r.ok)return unlocked(t.thread_id);i.value="";e.textContent=r.wait?waitTxt(r.wait):tr("lk_wrong");i.focus()})}
function bioUnlock(quiet){var t=st.th,L=t&&lkMap()[t.thread_id];if(!L||!L.bio||lkWait(t.thread_id))return;
  bioGet(L.bio).then(function(ok){if(ok&&st.th&&st.th.thread_id===t.thread_id&&$("lkF"))unlocked(t.thread_id);else if(!ok&&!quiet)toast(tr("lk_bio_no"))})}
function forgotLock(){var t=st.th;if(!t)return;askDlg({title:tr("lk_forgot"),text:tr("lk_forgot_q"),ok:tr("lk_forgot_ok")}).then(function(ok){if(!ok)return;
  lkSave(t.thread_id,null);lss(lkFk(t.thread_id),null);var go=function(){location.href="login?next=pesan"};
  try{sb.auth.signOut({scope:"local"}).then(go,go)}catch(e){go()}})}
/* Dialog isi PIN/sandi (untuk ubah/hapus kunci dari luar layar kunci). Resolve true bila benar. */
function secretDlg(tid){return new Promise(function(res){var L=lkMap()[tid],pin=L&&L.k==="pin",d=document.createElement("dialog"),done=false;d.className="aqd";
  d.innerHTML='<form class="aqf" novalidate><h3>'+esc(tr("lk_verify"))+'</h3><input type="password" '+(pin?'inputmode="numeric" pattern="[0-9]*" maxlength="6"':'maxlength="64"')+' autocomplete="off" aria-label="'+esc(tr(pin?"lk_pin":"lk_pw"))+'" placeholder="'+esc(tr(pin?"lk_pin":"lk_pw"))+'"><p class="mp-lke" role="alert"></p>'+
   '<div class="row"><button type="button" class="btn ghost sm" data-c="1">'+esc(tr("k_cancel"))+'</button><button class="btn pri sm" type="submit">'+esc(tr("lk_open"))+'</button></div></form>';
  document.body.appendChild(d);var f=d.querySelector("form"),i=d.querySelector("input"),e=d.querySelector(".mp-lke");
  function fin(v){if(done)return;done=true;res(v);if(d.open)d.close();d.remove()}
  d.addEventListener("close",function(){fin(false)});d.querySelector("[data-c]").addEventListener("click",function(){fin(false)});
  f.addEventListener("submit",function(ev){ev.preventDefault();if(!i.value)return;attempt(tid,i.value).then(function(r){if(r.ok)return fin(true);i.value="";e.textContent=r.wait?waitTxt(r.wait):tr("lk_wrong")})});
  d.showModal();i.focus()})}
function guard(tid){return st.un===tid||!hasLock(tid)?Promise.resolve(true):secretDlg(tid)}
function lockDlg(tid){if(!canLock())return toast(tr("lk_nosup"));
  bioAvail().then(function(bio){var d=document.createElement("dialog"),kind="pin";d.className="aqd mp-lkd";
    d.innerHTML='<form class="aqf" novalidate><h3>'+esc(tr("lk_set"))+'</h3><p>'+esc(tr("lk_set_p"))+'</p>'+
     '<div class="mp-seg" role="radiogroup"><button type="button" role="radio" aria-checked="true" class="on" data-k="pin">'+esc(tr("lk_pin"))+'</button><button type="button" role="radio" aria-checked="false" data-k="pw">'+esc(tr("lk_pw"))+'</button></div>'+
     '<input name="a" type="password" autocomplete="new-password"><input name="b" type="password" autocomplete="new-password" placeholder="'+esc(tr("lk_again"))+'" aria-label="'+esc(tr("lk_again"))+'">'+
     (bio?'<label class="mp-ck"><input type="checkbox" name="bio" checked> <span>'+esc(tr("lk_bio"))+'</span></label>':"")+
     '<p class="mp-lke" role="alert"></p><div class="row"><button type="button" class="btn ghost sm" data-c="1">'+esc(tr("k_cancel"))+'</button><button class="btn pri sm" type="submit">'+esc(tr("lk_save"))+'</button></div></form>';
    document.body.appendChild(d);var f=d.querySelector("form"),a=f.a,b=f.b,e=d.querySelector(".mp-lke"),segs=d.querySelectorAll("[data-k]");
    function mode(k){kind=k;[].forEach.call(segs,function(x){var on=x.dataset.k===k;x.classList.toggle("on",on);x.setAttribute("aria-checked",on)});
      a.value=b.value="";e.textContent="";a.placeholder=tr(k==="pin"?"lk_ph_pin":"lk_ph_pw");a.setAttribute("aria-label",a.placeholder);a.maxLength=k==="pin"?6:64;
      [a,b].forEach(function(x){x.inputMode=k==="pin"?"numeric":"text"})}
    mode("pin");[].forEach.call(segs,function(x){x.addEventListener("click",function(){mode(x.dataset.k)})});
    d.addEventListener("close",function(){d.remove()});d.querySelector("[data-c]").addEventListener("click",function(){d.close()});
    f.addEventListener("submit",function(ev){ev.preventDefault();var v=a.value;
      if(kind==="pin"&&!/^\d{4,6}$/.test(v))return e.textContent=tr("lk_e_pin");if(kind==="pw"&&v.length<6)return e.textContent=tr("lk_e_pw");if(v!==b.value)return e.textContent=tr("lk_e_same");
      var salt=crypto.getRandomValues(new Uint8Array(16)),wantBio=bio&&f.bio&&f.bio.checked,btn=f.querySelector("[type=submit]");btn.disabled=true;
      kdf(v,salt).then(function(h){var rec={k:kind,s:b64(salt),h:h,bio:null};
        var next=wantBio?bioMake(tid).then(function(id){rec.bio=id},function(){toast(tr("lk_bio_fail"))}):Promise.resolve();
        return next.then(function(){lkSave(tid,rec);lss(lkFk(tid),null);if(st.th&&st.th.thread_id===tid)st.un=tid;try{sessionStorage.removeItem("gwm_draft_"+tid)}catch(x){}
          d.close();drawList();persistOut();toast(tr("lk_on"))})}).catch(function(){btn.disabled=false;e.textContent=tr("ms_err")})});
    d.showModal();a.focus()})}
function lockItems(t){var id=t.thread_id;if(!canLock())return[];
  if(!hasLock(id))return[{ic:"lock",t:tr("lk_lock"),fn:function(){lockDlg(id)}}];
  return[{ic:"lock",t:tr("lk_change"),fn:function(){guard(id).then(function(ok){if(ok)lockDlg(id)})}},
    {ic:"x",t:tr("lk_remove"),fn:function(){guard(id).then(function(ok){if(!ok)return;askDlg({title:tr("lk_remove"),text:tr("lk_remove_q"),ok:tr("lk_remove")}).then(function(y){if(!y)return;
      lkSave(id,null);lss(lkFk(id),null);drawList();toast(tr("lk_removed"))})})}}]}
/* ---------- Event ---------- */
function rowMenu(tid,anchor){var t=st.inbox.filter(function(y){return y.thread_id===tid})[0];if(!t)return;
  pop(anchor,prefItems(t).concat(lockItems(t),[{ic:"user",t:tr("ms_profile"),fn:function(){location.href="profil?u="+t.other_id}}]))}
/* Tekan lama (HP) / klik kanan (PC) pada baris chat atau gelembung = menu aksi, seperti WhatsApp/Telegram. */
var lp={t:0,x:0,y:0,at:0};
function ctx(el,x,y){var tid=el.dataset.t,mid=el.dataset.id,a=el;
  if(x!=null&&(x||y))a={getBoundingClientRect:function(){return{left:x,right:x,top:y,bottom:y}}};
  if(tid)return rowMenu(tid,a);var m=mid&&st.ms[mid];if(m)msgMenu(a,m)}
function ctxEl(t){return t.closest&&t.closest(".mp-row[data-t],.ms-b[data-id]")}
root.addEventListener("touchstart",function(ev){clearTimeout(lp.t);var el=ctxEl(ev.target);if(!el||ev.touches.length!==1||ev.target.closest("audio,a,button:not(.mp-rm)"))return;
  var p=ev.touches[0];lp.x=p.clientX;lp.y=p.clientY;lp.t=setTimeout(function(){lp.at=Date.now();try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}ctx(el,lp.x,lp.y)},480)},{passive:true});
root.addEventListener("touchmove",function(ev){var p=ev.touches[0];if(p&&(Math.abs(p.clientX-lp.x)>10||Math.abs(p.clientY-lp.y)>10))clearTimeout(lp.t)},{passive:true});
["touchend","touchcancel","scroll"].forEach(function(n){root.addEventListener(n,function(){clearTimeout(lp.t)},{passive:true,capture:true})});
document.addEventListener("click",function(ev){if(lp.at&&Date.now()-lp.at<900){lp.at=0;ev.stopImmediatePropagation();ev.preventDefault()}},true);
root.addEventListener("contextmenu",function(ev){var el=ctxEl(ev.target);if(!el||ev.target.closest("input,textarea"))return;ev.preventDefault();clearTimeout(lp.t);if(lp.at&&Date.now()-lp.at<900)return;ctx(el,ev.clientX,ev.clientY)});
root.addEventListener("click",function(ev){var b=ev.target.closest("[data-x]"),x=b&&b.dataset.x;
  if(!b){var rw=ev.target.closest(".mp-row[data-t]");if(rw)return openThread(rw.dataset.t,"push");
    var im=ev.target.closest(".ms-img");if(im&&im.src)return lightbox(im.src);return}
  if(x==="new")return newDlg();
  if(x==="lkbio")return bioUnlock();if(x==="lkforgot")return forgotLock();
  if(x==="f"){st.f=b.dataset.f;st.q="";st.hits={};var q=$("mpQ");if(q)q.value="";return drawList()}
  if(x==="smenu")return pop(b,[{ic:"chk",t:tr("ms_readall"),fn:function(){sb.rpc("chat_mark_all_read").then(function(r){if(r.error)return toast(r.error.message);loadInbox();if(st.th)loadThread()})}},
    {ic:"user",t:tr(st.pShow?"ms_pres_hide":"ms_pres_show"),fn:togglePres}]);
  if(x==="rmenu"){ev.stopPropagation();return rowMenu(b.dataset.t,b)}
  if(x==="clr"){st.q="";st.hits={};var qi=$("mpQ");if(qi){qi.value="";qi.focus()}b.hidden=true;return drawList()}
  if(x==="back"){if(st.pushed)return history.back();setURL(null,"replace");return closeThread()}
  if(!st.th)return;
  if(x==="dis")return disDlg(st.th);
  if(x==="tmenu")return pop(b,prefItems(st.th).concat([{ic:"clock",t:tr("ms_dis_t"),fn:function(){disDlg(st.th)}}],lockItems(st.th),[{ic:"user",t:tr("ms_profile"),fn:function(){location.href="profil?u="+st.th.other_id}},{ic:"ban",t:st.th.blocked?tr("ms_unblock"):tr("ms_block"),danger:!st.th.blocked,fn:function(){blockFlow(st.th)}}]));
  if(x==="send")return send();if(x==="img")return $("mFile").click();if(x==="mic")return mic();
  if(x==="retry")return retryOut(b.dataset.c);if(x==="odel")return discardOut(b.dataset.c);if(x==="oedit")return editOut(b.dataset.c);
  if(x==="emo"){var e=$("mEmo");if(e)e.hidden=!e.hidden;return}
  if(x==="ins"){var ta=$("mTxt");if(!ta)return;var s=ta.selectionStart==null?ta.value.length:ta.selectionStart,en=ta.selectionEnd==null?s:ta.selectionEnd;
    ta.value=ta.value.slice(0,s)+b.dataset.e+ta.value.slice(en);ta.selectionStart=ta.selectionEnd=s+b.dataset.e.length;grow(ta);draft();ta.focus();return}
  if(x==="rpx"){st.reply=null;return paintReply()}
  if(x==="bottom")return scrollBottom();
  if(x==="acc")return sb.rpc("chat_accept",{p_thread:st.th.thread_id}).then(function(){loadInbox(function(){loadThread()})});
  if(x==="blk")return blockFlow(st.th);
  if(x==="mm"){var m=st.ms[b.dataset.m];if(m)return msgMenu(b,m)}
  if(x==="rx")return react(b.dataset.m,b.dataset.e);
  if(x==="jump"){var n=st.nodes[b.dataset.m];if(n){n.scrollIntoView({block:"center",behavior:"smooth"});n.classList.add("hl");setTimeout(function(){n.classList.remove("hl")},1400)}}});
root.addEventListener("keydown",function(ev){var t=ev.target;
  if(t.id==="mpQ"&&ev.key==="Escape"&&t.value){ev.preventDefault();t.value="";st.q="";st.hits={};var sx=root.querySelector(".mp-sx");if(sx)sx.hidden=true;return drawList()}
  if(t.id==="mTxt"){if(ev.key==="Enter"&&!ev.shiftKey&&!ev.isComposing){ev.preventDefault();send()}
    if(ev.key==="Escape"&&st.reply){st.reply=null;paintReply()}return}
  if((ev.key==="Enter"||ev.key===" ")&&t.classList&&t.classList.contains("mp-row")&&t.dataset.t){ev.preventDefault();openThread(t.dataset.t,"push")}});
root.addEventListener("input",function(ev){var t=ev.target;
  if(t.id==="mpQ"){st.q=t.value.trim();var sx=root.querySelector(".mp-sx");if(sx)sx.hidden=!t.value;drawList();clearTimeout(st.qT);st.qT=setTimeout(function(){findText(st.q)},300);return}
  if(t.id==="mTxt"){grow(t);draft();var n=Date.now();if(st.tch&&t.value&&n-st.lastTyp>2500){st.lastTyp=n;try{st.tch.send({type:"broadcast",event:"typ",payload:{u:me.id}})}catch(e){}}}});
root.addEventListener("change",function(ev){if(ev.target.id!=="mFile")return;var f=ev.target.files[0];ev.target.value="";if(f)pickImage(f)});
root.addEventListener("paste",function(ev){if(ev.target.id!=="mTxt")return;var cd=ev.clipboardData,f=cd&&cd.files&&cd.files[0];if(f&&/^image\//.test(f.type)){ev.preventDefault();pickImage(f)}});
root.addEventListener("dragover",function(ev){if(st.th&&ev.dataTransfer&&[].indexOf.call(ev.dataTransfer.types||[],"Files")>=0)ev.preventDefault()});
root.addEventListener("drop",function(ev){if(!st.th||!ev.dataTransfer||!ev.dataTransfer.files.length)return;ev.preventDefault();var f=ev.dataTransfer.files[0];if(/^image\//.test(f.type))pickImage(f);else toast(tr("ms_type"))});
root.addEventListener("submit",function(ev){if(ev.target.id==="lkF"){ev.preventDefault();pwUnlock()}});
["pointerdown","keydown","touchstart"].forEach(function(n){root.addEventListener(n,function(){st.act=Date.now()},{passive:true,capture:true})});
/* ---------- Realtime + awal ---------- */
/* Antar tab: tab yang mengirim/menerima/membaca pesan memberi tahu tab lain milik akun yang sama, jadi tab lain ikut segar tanpa refresh
   (juga saat koneksi realtime tab latar sedang diperlambat Chrome). */
var xb=null,xT=null;
function xsend(){try{if(xb)xb.postMessage({u:me&&me.id,t:Date.now()})}catch(e){}}
function xsync(){clearTimeout(xT);xT=setTimeout(function(){if(!me||!$("mp"))return;loadInbox();if(st.th)loadThread();peerPoll()},250)}
function xinit(){if(xb||!me)return;try{if(window.BroadcastChannel){xb=new BroadcastChannel("gwm-pesan-"+me.id);xb.onmessage=function(e){if(e&&e.data&&e.data.u===me.id)xsync()}}}catch(e){xb=null}
  window.addEventListener("online",xsync);window.addEventListener("focus",xsync);window.addEventListener("pageshow",xsync)}
function rtStart(){var t,tx;xinit();
  function onMsg(p){var n=p&&p.new;if(!document.hidden)xsend();clearTimeout(t);t=setTimeout(loadInbox,350);if(p&&p.eventType==="INSERT"&&n&&n.sender_id!==me.id)markDlv();
    if(!n||!st.th||n.thread_id!==st.th.thread_id||lk(n.thread_id))return;
    if(n.expires_at&&new Date(n.expires_at)<=new Date()){dropNode(n.id);return}
    ingest1(n)}
  function onRx(){if(!st.th||lk(st.th.thread_id))return;clearTimeout(tx);tx=setTimeout(loadRx,250)}
  try{st.gch=sb.channel("pesan-"+me.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"chat_messages"},onMsg).on("postgres_changes",{event:"UPDATE",schema:"public",table:"chat_messages"},onMsg)
    .subscribe(function(s){st.rtOk=s==="SUBSCRIBED";if(st.rtOk){loadInbox();if(st.th)loadThread()}})}catch(e){}
  /* Reaksi di kanal terpisah: bila schema_pesan_v3.sql belum dijalankan, pesan tetap realtime. */
  try{st.rxCh=sb.channel("pesan-rx-"+me.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"chat_reactions"},onRx).on("postgres_changes",{event:"UPDATE",schema:"public",table:"chat_reactions"},onRx).subscribe()}catch(e){}
  st.iI=setInterval(function(){if(!st.rtOk||Date.now()-st.lastInbox>(document.hidden?120000:60000))loadInbox()},20000)}
function route(mode){var t=new URLSearchParams(location.search).get("t");if(t)openThread(t,mode);else{closeThread()}}
window.addEventListener("popstate",function(){if(me&&$("mp"))route(null)});
document.addEventListener("visibilitychange",function(){if(document.hidden){st.hideAt=Date.now();return}
  if(me&&$("mp")){if(st.un&&Date.now()-st.hideAt>30000)relock();ping();markDlv();loadInbox();if(st.th){loadThread();peerPoll()}}});
window.addEventListener("storage",function(e){if(me&&e.key==="gwm_lock_"+me.id){st.lm=null;if($("mp"))drawList()}});
sb.auth.getSession().then(function(s){me=s.data.session&&s.data.session.user;if(!me)return need();
  var u=Q.get("u"),t=Q.get("t");
  sb.rpc("chat_inbox").then(function(r){if(r.error)return fail(r.error);
    shell();st.inbox=r.data||[];st.lastInbox=Date.now();drawList();title();loadOut();rtStart();
    ping();markDlv();setInterval(ping,45000);try{sb.rpc("chat_presence_get").then(function(x){if(!x.error&&typeof x.data==="boolean")st.pShow=x.data},function(){})}catch(e){}
    if(u)return openWith(u);
    if(t)return openThread(t,null)})});
})();
