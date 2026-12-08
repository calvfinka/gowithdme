/* Panel Pesan v2: dua kolom (daftar + percakapan), filter, sematkan/bisukan/arsip, balas, reaksi, tarik pesan, centang baca,
   indikator mengetik, cari pengguna, emoji, tempel/seret gambar, draf. Teks, gambar, voice note maks. 5 MB, hilang 10 menit.
   Aturan ditegakkan di supabase/schema_pesan.sql + schema_pesan_v2.sql. */
(function(){
var tr=window.IB_T||function(k){return k};
if(!window.sb){msg(tr("a_notready"),"err");return}
var root=$("pRoot"),Q=new URLSearchParams(location.search),me=null,MAX=5*1024*1024,BASE=document.title;
var EXT={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","audio/webm":"webm","audio/ogg":"ogg","audio/mp4":"mp4","audio/mpeg":"mp3"};
var RX6=["👍","❤️","😂","😮","😢","🙏"];
var EMO=["😀","😂","😍","🥰","😊","😉","😎","🤔","😅","😢","😭","😡","👍","👎","🙏","👏","🙌","💪","🔥","🎉","❤️","💚","✨","👋","🤝","⛰️","🏕️","🎶","🎤","🎫","🚗","📍"];
var st={inbox:[],f:"all",q:"",th:null,ms:{},nodes:{},reply:null,gch:null,tch:null,iI:null,pT:null,pushed:false,tick:null,rec:null,lastTyp:0,typTO:null,typing:false,busy:false,stick:true,rt:null,pop:null};
var I={plus:'<path d="M12 5v14M5 12h14"/>',more:'<circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/>',back:'<path d="M15 18l-6-6 6-6"/>',
send:'<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>',img:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10a7 7 0 01-14 0M12 17v5"/>',smile:'<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
reply:'<path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 00-4-4H4"/>',pin:'<path d="M12 17v5M9 3h6l-1 7 3 3H7l3-3-1-7z"/>',mute:'<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/>',
arch:'<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 002 2h12a2 2 0 002-2V8M10 12h4"/>',x:'<path d="M18 6L6 18M6 6l12 12"/>',flag:'<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/>',trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',down:'<path d="M12 5v14M5 12l7 7 7-7"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',ban:'<circle cx="12" cy="12" r="10"/><path d="M4.9 4.9l14.2 14.2"/>',chk:'<path d="M5 12l5 5L20 7"/>',srch:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',chat:'<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>'};
function ic(n){return'<svg class="mi" viewBox="0 0 24 24" aria-hidden="true">'+I[n]+"</svg>"}
function toast(m){var t=$("toast");if(!t)return;t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove("on")},Math.max(2800,m.length*60))}
function av(p){var u=p.avatar_url;return'<span class="pav" aria-hidden="true"'+(u?' style="background:center/cover url(\''+esc(u).replace(/\'/g,"%27")+'\')"':"")+'>'+(u?"":esc((p.nickname||"?").charAt(0).toUpperCase()))+'</span>'}
function nm(p){return p.nickname||tr("k_user")}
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
   '<label class="mp-sr">'+ic("srch")+'<input id="mpQ" type="search" autocomplete="off" placeholder="'+esc(tr("ms_search"))+'" aria-label="'+esc(tr("ms_search"))+'"></label>'+
   '<div class="mp-chips" id="mpChips" role="tablist"></div><div class="mp-list" id="mpList" aria-live="polite"></div><div id="mpTip"></div></aside>'+
   '<section class="mp-main" id="mpMain"></section></div>';
  var tip=$("mpTip");if(tip&&window.GWMBot)tip.innerHTML=GWMBot.tipHtml("inbox");
  placeholder()}
function placeholder(){var m=$("mpMain");if(m)m.innerHTML='<div class="mp-ph">'+ic("chat")+'<p>'+esc(tr("ms_pick"))+'</p><button class="btn" data-x="new" type="button">'+esc(tr("ms_new"))+'</button></div>'}
/* ---------- Kotak masuk ---------- */
function loadInbox(cb){sb.rpc("chat_inbox").then(function(r){
  if(r.error){if(!$("mp"))return fail(r.error);return}
  st.inbox=r.data||[];drawList();syncTh();title();if(cb)cb()})}
function title(){var n=0;st.inbox.forEach(function(x){if(!x.muted&&!x.archived)n+=x.unread||0});document.title=(n?"("+n+") ":"")+BASE}
function counts(){var c={unread:0,req:0,arch:0};st.inbox.forEach(function(x){if(x.archived){c.arch++;return}if(isReq(x))c.req++;if(x.unread)c.unread++});return c}
function visible(){var q=st.q.toLowerCase();return st.inbox.filter(function(x){
  if(q)return nm(x).toLowerCase().indexOf(q)>=0||(x.last_body||"").toLowerCase().indexOf(q)>=0;
  if(st.f==="arch")return x.archived;if(x.archived)return false;
  if(st.f==="unread")return x.unread>0;if(st.f==="req")return isReq(x);return !isReq(x)})}
function prev(x){return x.last_kind==="image"?"🖼 "+esc(tr("ms_img")):x.last_kind==="voice"?"🎤 "+esc(tr("ms_vn")):x.last_body?esc(x.last_body.slice(0,60)):'<i>'+esc(tr("ms_gone"))+'</i>'}
function row(x){var on=st.th&&st.th.thread_id===x.thread_id;
  var tk=x.last_mine&&x.last_kind?'<span class="mtk'+(x.last_read?" rd":"")+'">'+(x.last_read?"✓✓":"✓")+'</span> ':"";
  return'<div class="mp-row'+(on?" on":"")+(x.unread?" unr":"")+'" data-t="'+x.thread_id+'" role="button" tabindex="0">'+av(x)+
   '<span class="mp-rb"><span class="mp-rt"><b>'+esc(nm(x))+(x.verified?" ✓":"")+'</b><time>'+(x.last_at?esc(rel(x.last_at)):"")+'</time></span>'+
   '<span class="mp-rp"><small>'+tk+prev(x)+'</small><span class="mp-ri">'+(x.muted?'<span class="mp-fl" title="'+esc(tr("ms_muted"))+'">'+ic("mute")+'</span>':"")+(x.pinned?'<span class="mp-fl" title="'+esc(tr("ms_pinned"))+'">'+ic("pin")+'</span>':"")+(x.unread?'<em class="nb'+(x.muted?" mt":"")+'">'+x.unread+'</em>':"")+'</span></span></span>'+
   '<button class="mp-rm" data-x="rmenu" data-t="'+x.thread_id+'" type="button" aria-label="'+esc(tr("ms_more"))+'">'+ic("more")+'</button></div>'}
function drawList(){var L=$("mpList"),C=$("mpChips");if(!L)return;var c=counts(),V=visible();
  var chips=[["all",tr("ms_f_all")],["unread",tr("ms_f_unread"),c.unread],["req",tr("ms_f_req"),c.req],["arch",tr("ms_f_arch"),c.arch]];
  C.innerHTML=chips.map(function(k){return'<button type="button" role="tab" aria-selected="'+(st.f===k[0])+'" class="mp-chip'+(st.f===k[0]&&!st.q?" on":"")+'" data-x="f" data-f="'+k[0]+'">'+esc(k[1])+(k[2]?' <em>'+k[2]+'</em>':"")+'</button>'}).join("");
  var h="";
  if(!st.q&&st.f==="all"&&c.req)h+='<button type="button" class="mp-reqb" data-x="f" data-f="req">'+ic("user")+'<span>'+esc(tr("ms_req_n",{n:c.req}))+'</span></button>';
  if(V.length){var pin=V.filter(function(x){return x.pinned&&!st.q}),rest=V.filter(function(x){return st.q||!x.pinned});
    if(pin.length)h+='<h2 class="mp-gh">'+esc(tr("ms_pinned"))+'</h2>'+pin.map(row).join("");
    if(rest.length)h+=(pin.length?'<h2 class="mp-gh">'+esc(tr("ms_all"))+'</h2>':"")+rest.map(row).join("")}
  else h+='<p class="meta mp-empty">'+esc(st.inbox.length?tr("ms_noresult"):tr("ms_empty"))+'</p>';
  L.innerHTML=h}
function syncTh(){if(!st.th)return;var t=st.inbox.filter(function(x){return x.thread_id===st.th.thread_id})[0];if(!t)return;
  var ch=t.status!==st.th.status||t.blocked!==st.th.blocked;st.th=t;if(ch){drawHead();drawComp()}}
/* ---------- Percakapan ---------- */
function setURL(id,mode){var u="pesan"+(id?"?t="+id:"");try{if(mode==="push"){history.pushState({mp:1},"",u);st.pushed=true}else history.replaceState({mp:id?1:0},"",u)}catch(e){}}
function leave(){clearInterval(st.pT);clearInterval(st.tick);clearTimeout(st.typTO);
  [st.tch].forEach(function(c){if(c){try{sb.removeChannel(c)}catch(e){}}});st.tch=null;
  if(st.rec){try{st.rec.stop()}catch(e){}}st.th=null;st.ms={};st.nodes={};st.reply=null;st.typing=false;closePop()}
function openThread(id,mode){var t=st.inbox.filter(function(x){return x.thread_id===id})[0];
  if(!t){return sb.rpc("chat_inbox").then(function(r){if(r.error)return fail(r.error);st.inbox=r.data||[];drawList();
    if(!st.inbox.some(function(x){return x.thread_id===id})){msg(tr("pf_nf"),"err");setURL(null,"replace");return placeholder()}openThread(id,mode)})}
  var had=!!st.th;if(mode==="push"&&had)mode="replace";leave();st.th=t;st.stick=true;if(mode)setURL(id,mode);
  $("mp").classList.add("has-t");drawList();
  $("mpMain").innerHTML='<div class="ms-h" id="mHead"></div><p class="ms-note">'+esc(tr("ms_rule"))+'</p>'+(window.GWMBot?GWMBot.tipHtml("thread"):"")+'<div id="mReq"></div>'+
   '<div class="ms-wrap"><div class="ms-list" id="mList" aria-live="polite"><div id="mItems"></div><p class="meta ms-gone" id="mGone" hidden>'+esc(tr("ms_gone_all"))+'</p></div>'+
   '<button type="button" class="mp-newp" id="mNew" data-x="bottom" hidden>'+ic("down")+'<span>'+esc(tr("ms_new_below"))+'</span></button></div><div id="mComp"></div>';
  drawHead();drawComp();loadThread();
  var L=$("mList");L.addEventListener("scroll",function(){st.stick=L.scrollHeight-L.scrollTop-L.clientHeight<80;if(st.stick)$("mNew").hidden=true});
  try{st.tch=sb.channel("typ-"+id,{config:{broadcast:{self:false}}}).on("broadcast",{event:"typ"},function(p){if(p&&p.payload&&p.payload.u!==me.id)typing()}).subscribe()}catch(e){}
  st.pT=setInterval(function(){if(!document.hidden)loadThread()},8000);st.tick=setInterval(left,1000);
  var ta=$("mTxt");if(ta&&window.matchMedia&&matchMedia("(min-width:820px)").matches)ta.focus()}
function closeThread(){st.pushed=false;leave();var m=$("mp");if(m)m.classList.remove("has-t");placeholder();drawList()}
function typing(){st.typing=true;subline();clearTimeout(st.typTO);st.typTO=setTimeout(function(){st.typing=false;subline()},3500)}
function drawHead(){var t=st.th,h=$("mHead");if(!h)return;
  h.innerHTML='<button class="ico-btn mp-back" data-x="back" type="button" aria-label="'+esc(tr("ms_back"))+'">'+ic("back")+'</button>'+
   '<a class="ms-who" href="profil?u='+t.other_id+'">'+av(t)+'<span class="mp-wn"><b>'+esc(nm(t))+(t.verified?" ✓":"")+'</b><small id="mSub"></small></span></a>'+
   '<button class="ico-btn" data-x="tmenu" type="button" aria-label="'+esc(tr("ms_more"))+'">'+ic("more")+'</button>';
  var r=$("mReq"),inc=isReq(t);
  if(r)r.innerHTML=inc?'<div class="ms-req">'+esc(tr("ms_req_in"))+' <button class="btn sm" data-x="acc" type="button">'+esc(tr("ms_acc"))+'</button> <button class="btn ghost sm" data-x="blk" type="button">'+esc(tr("ms_block"))+'</button></div>':"";
  subline()}
function subline(){var s=$("mSub"),t=st.th;if(!s||!t)return;s.textContent=st.typing?tr("ms_typing"):t.status==="request"?(t.started_by===me.id?tr("ms_wait_s"):tr("ms_req_s")):"";s.classList.toggle("ty",st.typing)}
function drawComp(){var c=$("mComp"),t=st.th;if(!c||!t)return;var ok=t.status==="accepted",old=document.getElementById("mTxt"),v=old?old.value:(function(){try{return sessionStorage.getItem("gwm_draft_"+t.thread_id)||""}catch(e){return""}})();
  if(t.blocked){c.innerHTML='<p class="ms-note">'+esc(tr("ms_blocked"))+'</p>';return}
  c.innerHTML='<div class="ms-rp" id="mRp" hidden></div><p class="ms-hint" id="mHint">'+(ok?"":esc(t.started_by===me.id?tr("ms_wait"):tr("ms_acc_hint")))+'</p>'+
   '<div class="mp-emo" id="mEmo" hidden>'+EMO.map(function(e){return'<button type="button" data-x="ins" data-e="'+e+'">'+e+'</button>'}).join("")+'</div>'+
   '<div class="ms-bar"><button class="ico-btn" data-x="img" type="button" aria-label="'+esc(tr("ms_img"))+'"'+(ok?"":" disabled")+'>'+ic("img")+'</button><input id="mFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden>'+
   '<button class="ico-btn" data-x="emo" type="button" aria-label="'+esc(tr("ms_emoji"))+'">'+ic("smile")+'</button>'+
   '<textarea id="mTxt" rows="1" maxlength="1000" placeholder="'+esc(tr("ms_ph"))+'"></textarea>'+
   '<button class="ico-btn" id="mMic" data-x="mic" type="button" aria-label="'+esc(tr("ms_vn"))+'"'+(ok?"":" disabled")+'>'+ic("mic")+'</button>'+
   '<button class="btn mp-send" id="mSend" data-x="send" type="button" aria-label="'+esc(tr("ms_send_btn"))+'">'+ic("send")+'</button></div><small class="mp-cnt" id="mCnt" hidden></small>';
  var ta=$("mTxt");ta.value=v;grow(ta);paintReply()}
function grow(ta){ta.style.height="auto";ta.style.height=Math.min(ta.scrollHeight,120)+"px";var n=ta.value.length,c=$("mCnt"),s=$("mSend");
  if(c){c.hidden=n<800;c.textContent=n+"/1000"}if(s)s.classList.toggle("idle",!ta.value.trim())}
function draft(){var ta=$("mTxt");if(!ta||!st.th)return;try{if(ta.value)sessionStorage.setItem("gwm_draft_"+st.th.thread_id,ta.value);else sessionStorage.removeItem("gwm_draft_"+st.th.thread_id)}catch(e){}}
function setReply(m){st.reply=m;paintReply();var ta=$("mTxt");if(ta)ta.focus()}
function paintReply(){var r=$("mRp");if(!r)return;if(!st.reply){r.hidden=true;r.innerHTML="";return}
  r.hidden=false;r.innerHTML='<div>'+ic("reply")+'<span><b>'+esc(st.reply.sender_id===me.id?tr("ms_you"):nm(st.th))+'</b><small>'+esc(snip(st.reply))+'</small></span></div><button class="ico-btn" data-x="rpx" type="button" aria-label="'+esc(tr("k_cancel"))+'">'+ic("x")+'</button>'}
function body(m){if(m.kind==="text")return'<span class="ms-t">'+esc(m.body).replace(/\n/g,"<br>")+'</span>';
  return m.kind==="image"?'<img class="ms-img" data-p="'+esc(m.file_path)+'" alt="'+esc(tr("ms_img"))+'" tabindex="0">':'<audio controls preload="none" data-p="'+esc(m.file_path)+'"></audio><small> '+mmss(m.duration_s||0)+'</small>'}
function quote(m){if(!m.reply_to)return"";var p=st.ms[m.reply_to];
  if(!p)return'<div class="ms-q gone">'+esc(tr("ms_gone_reply"))+'</div>';
  return'<button type="button" class="ms-q" data-x="jump" data-m="'+p.id+'"><b>'+esc(p.sender_id===me.id?tr("ms_you"):nm(st.th))+'</b><span>'+esc(snip(p))+'</span></button>'}
function tick(d,m){var t=d.querySelector(".mtk");if(t){t.textContent=m.read_at?"✓✓":"✓";t.classList.toggle("rd",!!m.read_at)}}
function mkNode(m){var mine=m.sender_id===me.id,d=document.createElement("div");
  d.className="ms-b"+(mine?" me":"");d.dataset.exp=new Date(m.expires_at).getTime();d.dataset.id=m.id;d.dataset.s=m.sender_id;d.dataset.ts=new Date(m.created_at).getTime();
  d.innerHTML=quote(m)+body(m)+'<span class="ms-rx"></span><small class="ms-m"><span class="lf"></span><time>'+esc(hm(m.created_at))+'</time>'+(mine?'<span class="mtk'+(m.read_at?" rd":"")+'">'+(m.read_at?"✓✓":"✓")+'</span>':"")+'</small>'+
   '<button class="ms-more" data-x="mm" data-m="'+m.id+'" type="button" aria-label="'+esc(tr("ms_more"))+'">'+ic("more")+'</button>';
  var f=d.querySelector("[data-p]");if(f)sb.storage.from("chat").createSignedUrl(f.dataset.p,600).then(function(s){if(s.data)f.src=s.data.signedUrl});
  var im=d.querySelector(".ms-img");if(im)im.addEventListener("load",function(){if(st.stick)scrollBottom()});
  return d}
function fixGroups(){var it=$("mItems");if(!it)return;var p=null;[].forEach.call(it.children,function(d){
  d.classList.toggle("gp",!!(p&&p.dataset.s===d.dataset.s&&+d.dataset.ts-+p.dataset.ts<120000));p=d})}
function dropNode(id){var d=st.nodes[id];if(!d)return;d.remove();delete st.nodes[id];delete st.ms[id];
  [].forEach.call(root.querySelectorAll('.ms-q[data-m="'+id+'"]'),function(q){var g=document.createElement("div");g.className="ms-q gone";g.textContent=tr("ms_gone_reply");q.replaceWith(g)});
  if(st.reply&&st.reply.id===id){st.reply=null;paintReply()}fixGroups()}
function scrollBottom(){var L=$("mList");if(L){L.scrollTop=L.scrollHeight;st.stick=true;var n=$("mNew");if(n)n.hidden=true}}
function rxApply(rows){var by={};rows.forEach(function(r){(by[r.message_id]=by[r.message_id]||[]).push(r)});
  Object.keys(st.nodes).forEach(function(id){var el=st.nodes[id].querySelector(".ms-rx");if(!el)return;
    el.innerHTML=(by[id]||[]).map(function(r){return'<button type="button" class="rx'+(r.mine?" mine":"")+'" data-x="rx" data-m="'+id+'" data-e="'+esc(r.emoji)+'">'+esc(r.emoji)+(r.n>1?' <i>'+r.n+'</i>':"")+'</button>'}).join("")})}
function loadThread(){var th=st.th;if(!th)return;var id=th.thread_id;
  Promise.all([sb.from("chat_messages").select("*").eq("thread_id",id).order("created_at").limit(200),sb.rpc("chat_reactions_of",{p_thread:id})]).then(function(a){
    if(!st.th||st.th.thread_id!==id)return;var r=a[0];if(r.error||!r.data)return;var items=$("mItems");if(!items)return;
    var seen={};r.data.forEach(function(m){seen[m.id]=1});Object.keys(st.nodes).forEach(function(k){if(!seen[k])dropNode(k)});
    var fresh=0,other=false,unread=false;
    r.data.forEach(function(m){var mine=m.sender_id===me.id;if(!mine&&!m.read_at)unread=true;st.ms[m.id]=m;
      if(st.nodes[m.id]){tick(st.nodes[m.id],m);return}
      var d=mkNode(m);items.appendChild(d);st.nodes[m.id]=d;fresh++;if(!mine)other=true});
    fixGroups();rxApply(a[1]&&a[1].data||[]);left();
    if(fresh){if(st.stick||!other)scrollBottom();else{var n=$("mNew");if(n)n.hidden=false}}
    if(unread&&!document.hidden)sb.rpc("chat_mark_read",{p_thread:id}).then(function(){loadInbox()});else if(fresh)loadInbox()})}
function left(){var it=$("mItems");if(!it)return;var now=Date.now();
  Object.keys(st.nodes).forEach(function(id){var d=st.nodes[id],s=(+d.dataset.exp-now)/1000;if(s<=0){dropNode(id);return}var l=d.querySelector(".lf");if(l)l.textContent=tr("ms_left",{t:mmss(s)})+" · "});
  var g=$("mGone");if(g)g.hidden=!!Object.keys(st.nodes).length}
/* ---------- Kirim ---------- */
function setBusy(b){st.busy=b;[].forEach.call(root.querySelectorAll(".ms-bar button"),function(x){x.disabled=b||(x.dataset.x!=="send"&&x.dataset.x!=="emo"&&st.th.status!=="accepted")})}
function args(o){if(st.reply)o.p_reply=st.reply.id;return o}
function afterSend(){st.reply=null;paintReply();loadThread();loadInbox()}
function send(){var t=$("mTxt");if(!t||st.busy)return;var v=t.value.trim();if(!v)return;
  if(window.IB_WordFilter){var wf=IB_WordFilter.enforce(v,{userId:me&&me.id,userLabel:(me&&(me.user_metadata&&me.user_metadata.full_name||me.email))||"Anggota",context:"chat_message"});if(!wf.ok)return toast(wf.message)}
  setBusy(true);var id=st.th.thread_id;
  sb.rpc("chat_send",args({p_thread:id,p_kind:"text",p_body:v,p_path:null,p_size:null,p_dur:null})).then(function(r){setBusy(false);
    if(r.error)return toast(r.error.message);t.value="";grow(t);draft();afterSend();scrollBottom();
    if(st.th&&st.th.status==="request"&&st.th.started_by===me.id)toast(tr("ms_sent_req"))})}
function sendFile(kind,blob,mime,dur){if(!st.th||st.th.status!=="accepted")return toast(tr("ms_acc_hint"));
  if(blob.size>MAX)return toast(tr("ms_big"));if(!EXT[mime])return toast(tr("ms_type"));
  var tid=st.th.thread_id,p=tid+"/"+me.id+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+EXT[mime];setBusy(true);
  sb.storage.from("chat").upload(p,blob,{contentType:mime,upsert:false}).then(function(u){if(u.error)throw u.error;
    return sb.rpc("chat_send",args({p_thread:tid,p_kind:kind,p_body:null,p_path:p,p_size:blob.size,p_dur:dur||null})).then(function(r){if(r.error){sb.storage.from("chat").remove([p]);throw r.error}})})
   .then(function(){afterSend();scrollBottom()}).catch(function(e){toast(e.message||tr("ms_err"))}).then(function(){setBusy(false)})}
function mic(){var b=$("mMic");if(st.rec){st.rec.stop();return}
  if(!navigator.mediaDevices||!window.MediaRecorder)return toast(tr("ms_mic_deny"));
  navigator.mediaDevices.getUserMedia({audio:true}).then(function(s){
    var mt=["audio/webm","audio/ogg","audio/mp4"].filter(function(x){return MediaRecorder.isTypeSupported(x)})[0]||"",ck=[],t0=Date.now(),iv,rec;
    rec=st.rec=new MediaRecorder(s,mt?{mimeType:mt,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000});
    rec.ondataavailable=function(e){if(e.data.size)ck.push(e.data)};
    rec.onstop=function(){clearInterval(iv);s.getTracks().forEach(function(x){x.stop()});var d=Math.round((Date.now()-t0)/1000),type=(rec.mimeType||mt||"audio/webm").split(";")[0];st.rec=null;
      if(b){b.innerHTML=ic("mic");b.classList.remove("rec")}if(d<1||!st.th)return;sendFile("voice",new Blob(ck,{type:type}),type,Math.min(d,120))};
    rec.start();if(b)b.classList.add("rec");iv=setInterval(function(){var d=(Date.now()-t0)/1000;if(b)b.textContent="⏹ "+mmss(d);if(d>=120)rec.stop()},250)
  }).catch(function(){toast(tr("ms_mic_deny"))})}
/* ---------- Aksi ---------- */
function pref(tid,o,done){var a={p_thread:tid};Object.keys(o).forEach(function(k){a[k]=o[k]});
  sb.rpc("chat_pref",a).then(function(r){if(r.error)return toast(r.error.message);loadInbox(done)})}
function prefItems(t){return[
  {ic:"pin",t:t.pinned?tr("ms_unpin"):tr("ms_pin"),fn:function(){pref(t.thread_id,{p_pinned:!t.pinned})}},
  {ic:"mute",t:t.muted?tr("ms_unmute"):tr("ms_mute"),fn:function(){pref(t.thread_id,{p_muted:!t.muted})}},
  {ic:"arch",t:t.archived?tr("ms_unarch"):tr("ms_arch"),fn:function(){pref(t.thread_id,{p_archived:!t.archived},function(){if(!t.archived&&st.th&&st.th.thread_id===t.thread_id&&matchMedia("(max-width:819px)").matches){setURL(null,"replace");closeThread()}})}}]}
function blockFlow(t){var go=t.blocked?Promise.resolve(true):askDlg({title:tr("ms_block"),text:tr("ms_sure_block"),ok:tr("ms_block")});
  go.then(function(ok){if(!ok)return;sb.rpc("chat_block",{p_user:t.other_id,p_on:!t.blocked}).then(function(r){if(r.error)return toast(r.error.message);loadInbox()})})}
function msgMenu(btn,m){var mine=m.sender_id===me.id,it=[{ic:"reply",t:tr("ms_reply"),fn:function(){setReply(m)}}];
  if(m.kind==="text")it.push({ic:"copy",t:tr("ms_copy"),fn:function(){var done=function(){toast(tr("ms_copied"))};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(m.body).then(done,function(){toast(tr("ms_err"))});else toast(tr("ms_err"))}});
  if(mine)it.push({ic:"trash",t:tr("ms_unsend"),danger:true,fn:function(){askDlg({title:tr("ms_unsend"),text:tr("ms_unsend_q"),ok:tr("ms_unsend")}).then(function(ok){if(!ok)return;
    sb.rpc("chat_unsend",{p_msg:m.id}).then(function(r){if(r.error)return toast(r.error.message);dropNode(m.id);loadInbox()})})}});
  else it.push({ic:"flag",t:tr("ms_rep"),danger:true,fn:function(){askDlg({title:tr("ms_rep"),text:tr("ms_rep_p"),input:true,ph:tr("ms_rep_p"),ok:tr("k_send")||"Kirim"}).then(function(why){if(why===null)return;
    sb.rpc("chat_report",{p_msg:m.id,p_reason:why}).then(function(r){toast(r.error?r.error.message:tr("ms_rep_ok"))})})}});
  pop(btn,it,function(e){react(m.id,e)})}
function react(mid,e){sb.rpc("chat_react",{p_msg:mid,p_emoji:e}).then(function(r){if(r.error)return toast(r.error.message);loadThread()})}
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
/* ---------- Event ---------- */
root.addEventListener("click",function(ev){var b=ev.target.closest("[data-x]"),x=b&&b.dataset.x;
  if(!b){var rw=ev.target.closest(".mp-row[data-t]");if(rw)return openThread(rw.dataset.t,"push");
    var im=ev.target.closest(".ms-img");if(im&&im.src)return lightbox(im.src);return}
  if(x==="new")return newDlg();
  if(x==="f"){st.f=b.dataset.f;st.q="";var q=$("mpQ");if(q)q.value="";return drawList()}
  if(x==="smenu")return pop(b,[{ic:"chk",t:tr("ms_readall"),fn:function(){sb.rpc("chat_mark_all_read").then(function(r){if(r.error)return toast(r.error.message);loadInbox();if(st.th)loadThread()})}}]);
  if(x==="rmenu"){ev.stopPropagation();var t=st.inbox.filter(function(y){return y.thread_id===b.dataset.t})[0];if(t)return pop(b,prefItems(t).concat([{ic:"user",t:tr("ms_profile"),fn:function(){location.href="profil?u="+t.other_id}}]))}
  if(x==="back"){if(st.pushed)return history.back();setURL(null,"replace");return closeThread()}
  if(!st.th)return;
  if(x==="tmenu")return pop(b,prefItems(st.th).concat([{ic:"user",t:tr("ms_profile"),fn:function(){location.href="profil?u="+st.th.other_id}},{ic:"ban",t:st.th.blocked?tr("ms_unblock"):tr("ms_block"),danger:!st.th.blocked,fn:function(){blockFlow(st.th)}}]));
  if(x==="send")return send();if(x==="img")return $("mFile").click();if(x==="mic")return mic();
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
  if(t.id==="mTxt"){if(ev.key==="Enter"&&!ev.shiftKey&&!ev.isComposing){ev.preventDefault();send()}
    if(ev.key==="Escape"&&st.reply){st.reply=null;paintReply()}return}
  if((ev.key==="Enter"||ev.key===" ")&&t.classList&&t.classList.contains("mp-row")&&t.dataset.t){ev.preventDefault();openThread(t.dataset.t,"push")}});
root.addEventListener("input",function(ev){var t=ev.target;
  if(t.id==="mpQ"){st.q=t.value.trim();return drawList()}
  if(t.id==="mTxt"){grow(t);draft();var n=Date.now();if(st.tch&&t.value&&n-st.lastTyp>2500){st.lastTyp=n;try{st.tch.send({type:"broadcast",event:"typ",payload:{u:me.id}})}catch(e){}}}});
root.addEventListener("change",function(ev){if(ev.target.id!=="mFile")return;var f=ev.target.files[0];ev.target.value="";if(f)sendFile("image",f,f.type)});
root.addEventListener("paste",function(ev){if(ev.target.id!=="mTxt")return;var cd=ev.clipboardData,f=cd&&cd.files&&cd.files[0];if(f&&/^image\//.test(f.type)){ev.preventDefault();sendFile("image",f,f.type)}});
root.addEventListener("dragover",function(ev){if(st.th&&ev.dataTransfer&&[].indexOf.call(ev.dataTransfer.types||[],"Files")>=0)ev.preventDefault()});
root.addEventListener("drop",function(ev){if(!st.th||!ev.dataTransfer||!ev.dataTransfer.files.length)return;ev.preventDefault();var f=ev.dataTransfer.files[0];if(/^image\//.test(f.type))sendFile("image",f,f.type);else toast(tr("ms_type"))});
/* ---------- Realtime + awal ---------- */
function rtStart(){var t;function onRT(p){clearTimeout(t);t=setTimeout(function(){loadInbox();var n=p&&p.new;if(st.th&&n&&n.thread_id===st.th.thread_id)loadThread()},350)}
  try{st.gch=sb.channel("pesan-"+me.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"chat_messages"},onRT).on("postgres_changes",{event:"UPDATE",schema:"public",table:"chat_messages"},onRT).subscribe()}catch(e){}
  st.iI=setInterval(function(){if(!document.hidden)loadInbox()},20000)}
function route(mode){var t=new URLSearchParams(location.search).get("t");if(t)openThread(t,mode);else{closeThread()}}
window.addEventListener("popstate",function(){if(me&&$("mp"))route(null)});
document.addEventListener("visibilitychange",function(){if(!document.hidden&&me&&$("mp")){loadInbox();if(st.th)loadThread()}});
sb.auth.getSession().then(function(s){me=s.data.session&&s.data.session.user;if(!me)return need();
  var u=Q.get("u"),t=Q.get("t");
  sb.rpc("chat_inbox").then(function(r){if(r.error)return fail(r.error);
    shell();st.inbox=r.data||[];drawList();title();rtStart();
    if(u)return openWith(u);
    if(t)return openThread(t,null)})});
})();
