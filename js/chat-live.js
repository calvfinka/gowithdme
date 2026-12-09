/* Notifikasi pesan di sisi situs: daftar Web Push otomatis (tanpa saklar), badge merah yang selalu segar, bunyi + pemberitahuan saat situs dibuka.
   Dimuat oleh js/push-sync.js. Server: tabel chat_push_subs, trigger trg_chat_push, Edge Function chat-push. */
(function(){
var W=window,D=document,N=navigator,C=W.IB_CONFIG||{},KEY="gwm_chatpush",LATER="gwm_chatpush_later";
var me="",ac=null,seen={},timer=null,saving=false;
var en=/^en/i.test(D.documentElement.lang||"");
function get(k){try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}}
function set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function token(){try{return Object.keys(localStorage).some(function(k){return/^sb-.+-auth-token$/.test(k)})}catch(e){return false}}
function canPush(){return!!(W.isSecureContext&&"serviceWorker" in N&&"PushManager" in W&&"Notification" in W&&W.IB_PushCore)}
function reg(){return N.serviceWorker.ready}
function drop(){set(KEY,null);if(canPush())reg().then(function(r){return r.pushManager.getSubscription()}).then(function(s){if(s)s.unsubscribe()}).catch(function(){})}
/* ---- daftar push ---- */
/* Service worker diberi tahu alamat langganan terakhir supaya bisa menyambung ulang SENDIRI saat aplikasi ditutup (sw.js: rotate/heal),
   dan didaftarkan pemeriksaan berkala (Chrome, aplikasi terpasang) yang memulihkan langganan yang hilang tanpa membuka aplikasi. */
function tell(ep){reg().then(function(r){if(r.active)r.active.postMessage({type:"gwm-ep",endpoint:ep});
  if(r.periodicSync&&r.periodicSync.register)return r.periodicSync.register("gwm-push-check",{minInterval:12*36e5})}).catch(function(){})}
function subscribe(force){
  if(!me||saving||!canPush()||Notification.permission!=="granted")return;
  var P=W.IB_PushCore,key=P.keyBytes(C.VAPID_PUBLIC_KEY);if(!key)return;saving=true;
  reg().then(function(r){return r.pushManager.getSubscription().then(function(s){
    if(s&&P.sameKey(s.options&&s.options.applicationServerKey,key))return s;
    return(s?s.unsubscribe():Promise.resolve()).then(function(){return r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})})})})
  .then(function(s){var o=get(KEY),row=P.subRow(s.toJSON());
    if(row&&o&&o.endpoint===row.endpoint&&!tell.done){tell.done=1;tell(row.endpoint)}
    if(!row||(!force&&o&&o.uid===me&&o.endpoint===row.endpoint&&Date.now()-o.ts<36e5))return;
    return sb.rpc("chat_push_save",{p_endpoint:row.endpoint,p_p256dh:row.p256dh,p_auth:row.auth,p_lang:en?"en":"id"}).then(function(x){if(!x.error){set(KEY,{uid:me,endpoint:row.endpoint,ts:Date.now()});tell(row.endpoint)}})})
  .catch(function(){}).then(function(){saving=false})}
/* Kartu penjelasan sebelum dialog izin peramban. "Nanti aja" (atau dialog ditutup tanpa memilih) = muncul lagi paling cepat 24 jam. */
function later(){set(LATER,Date.now())}
function askCard(){
  if(!canPush()||Notification.permission!=="default"||Date.now()-(get(LATER)||0)<864e5||D.getElementById("gwmAsk"))return;
  var c=D.createElement("div");c.id="gwmAsk";c.setAttribute("role","dialog");c.setAttribute("aria-labelledby","gwmAskT");
  c.innerHTML='<p id="gwmAskT">'+(en?"Turn on notifications so you don\u2019t miss messages":"Aktifkan notif biar nggak ketinggalan pesan")+'</p><div><button type="button" data-a="no">'+(en?"Not now":"Nanti aja")+'</button><button type="button" data-a="yes">'+(en?"Turn on":"Aktifkan")+'</button></div>';
  c.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;c.remove();
    if(b.getAttribute("data-a")!=="yes")return later();
    try{Promise.resolve(Notification.requestPermission()).then(function(p){if(p==="granted")subscribe(true);else if(p==="default")later()}).catch(later)}catch(x){later()}});
  D.body.appendChild(c)}
/* ---- bunyi ---- */
function unlock(){try{var A=W.AudioContext||W.webkitAudioContext;if(!A)return;ac=ac||new A();if(ac.state==="suspended")ac.resume()}catch(e){}}
function ready(){return!!ac&&ac.state==="running"}
function ding(){if(!ready())return;[[880,0],[1320,.12]].forEach(function(n){var o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+n[1];
  o.frequency.value=n[0];g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.2,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.25);
  o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+.27)})}
/* ---- badge ---- */
function mark(host,sel,tag,cls,n){if(!host)return;var all=host.querySelectorAll(sel);
  if(!n){[].forEach.call(all,function(b){b.remove()});return}
  if(!all.length){var b=D.createElement(tag);b.className=cls;host.appendChild(b);all=[b]}
  [].forEach.call(all,function(b){b.textContent=n>99?"99+":n})}
function paint(n){
  var t=D.getElementById("tbMsgBadge");if(t){t.textContent=n>99?"99+":n||"";t.hidden=!n}
  mark(D.querySelector("#mm .mm-msg"),".nb","b","nb",n);mark(D.getElementById("pwChat"),".pw-count","b","pw-count",n);
  var i=D.querySelector(".mm-ico");if(i){if(n)i.dataset.m="1";else delete i.dataset.m}
  try{if(N.setAppBadge)(n?N.setAppBadge(n):N.clearAppBadge()).catch(function(){})}catch(e){}}
var xb=null;try{if(W.BroadcastChannel){xb=new W.BroadcastChannel("gwm-badge");xb.onmessage=function(e){var d=e&&e.data;if(d&&d.u===me&&typeof d.n==="number")paint(d.n)}}}catch(e){xb=null}
function refresh(){if(me)sb.rpc("chat_unread").then(function(r){if(!r.error){var n=+r.data||0;paint(n);try{if(xb)xb.postMessage({u:me,n:n})}catch(e){}}},function(){})}
function soon(){clearTimeout(timer);timer=setTimeout(refresh,500)}
/* ---- pesan masuk saat situs terbuka ---- */
function viewing(tid){return!D.hidden&&D.hasFocus()&&/\/pesan(\.html)?$/.test(location.pathname)&&new URLSearchParams(location.search).get("t")===tid}
function banner(x){var a=D.getElementById("gwmMsgPop");if(a)a.remove();
  var nm=x.nickname||(en?"Someone":"Pengguna"),u=x.avatar_url;
  a=D.createElement("a");a.id="gwmMsgPop";a.setAttribute("role","status");a.href="pesan?t="+encodeURIComponent(x.thread_id);
  a.setAttribute("aria-label",(en?"New message from ":"Pesan baru dari ")+nm);a.dataset.name=nm;
  var ic=D.createElement("span");ic.className="gp-av";
  if(u&&/^https:\/\//.test(u))ic.style.backgroundImage="url('"+u.replace(/'/g,"%27")+"')";else ic.textContent=nm.charAt(0).toUpperCase();
  var tx=D.createElement("span");tx.className="gp-tx";
  var b=D.createElement("b");b.textContent=nm;var sm=D.createElement("small");sm.textContent=en?"New message":"Pesan baru";
  tx.appendChild(b);tx.appendChild(sm);
  var go=D.createElement("span");go.className="gp-go";go.textContent=en?"Open":"Buka";
  a.appendChild(ic);a.appendChild(tx);a.appendChild(go);
  /* geser ke atas = tutup */
  var y0=null;a.addEventListener("touchstart",function(e){y0=e.touches[0].clientY},{passive:true});
  a.addEventListener("touchmove",function(e){if(y0==null)return;var d=e.touches[0].clientY-y0;if(d<0)a.style.transform="translateY("+d+"px)"},{passive:true});
  a.addEventListener("touchend",function(e){if(y0==null)return;var d=e.changedTouches[0].clientY-y0;y0=null;if(d<-24){e.preventDefault();a.remove()}else a.style.transform=""});
  D.body.appendChild(a);
  try{if(N.vibrate)N.vibrate([120,60,120])}catch(e){}
  setTimeout(function(){a.classList.add("out");setTimeout(function(){a.remove()},220)},6000)}
function incoming(m){
  if(!m||m.sender_id===me||seen[m.id])return;seen[m.id]=1;soon();
  sb.rpc("chat_inbox").then(function(r){
    var x=(r.data||[]).filter(function(y){return y.thread_id===m.thread_id})[0];
    if(!x||x.blocked||x.muted||viewing(x.thread_id))return;
    if(D.hidden&&canPush()&&Notification.permission==="granted")return; /* sudah ditangani notifikasi HP */
    if(get("gwm_chat_last")===m.id)return;set("gwm_chat_last",m.id);   /* banyak tab: bunyi sekali */
    ding();if(!D.hidden)banner(x)},function(){})}
function start(uid){
  me=uid;
  var s=D.createElement("style");s.textContent="#tbMsgBadge,#mm .mm-msg .nb,#pwChat .pw-count{background:#E11D2E!important;color:#fff!important}#pwChat .pw-count~.pw-count,#mm .mm-msg .nb~.nb{display:none}"+
    "#gwmMsgPop{position:fixed;left:10px;right:10px;top:calc(env(safe-area-inset-top,0px) + 10px);margin:0 auto;max-width:400px;box-sizing:border-box;z-index:2147483000;display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:18px;background:#17181c;color:#fff;text-decoration:none;box-shadow:0 10px 34px rgba(0,0,0,.4);animation:gpIn .28s cubic-bezier(.2,.9,.3,1.1);touch-action:pan-x}"+
    "#gwmMsgPop.out{opacity:0;transform:translateY(-14px);transition:opacity .2s,transform .2s}"+
    "@keyframes gpIn{from{opacity:0;transform:translateY(-24px) scale(.97)}}@media(prefers-reduced-motion:reduce){#gwmMsgPop{animation:none}}"+
    "#gwmMsgPop .gp-av{flex:none;width:42px;height:42px;border-radius:50%;background:#0E5A46 center/cover;display:grid;place-items:center;font-weight:800;font-size:18px}"+
    "#gwmMsgPop .gp-tx{flex:1;min-width:0;display:grid;gap:1px}#gwmMsgPop b{font-size:15px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gwmMsgPop small{font-size:12.5px;color:#c9cbd1}"+
    "#gwmMsgPop .gp-go{flex:none;padding:7px 14px;border-radius:999px;background:#fff;color:#17181c;font-size:13px;font-weight:800}"+
    "#gwmAsk{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 12px);margin:auto;max-width:380px;box-sizing:border-box;z-index:9998;padding:14px 16px;border-radius:14px;background:#17181c;color:#fff;box-shadow:0 8px 30px rgba(0,0,0,.35)}"+
    "#gwmAsk p{margin:0 0 12px;font-weight:700;line-height:1.4}#gwmAsk div{display:flex;justify-content:flex-end;gap:8px}"+
    "#gwmAsk button{min-height:40px;padding:0 16px;border:0;border-radius:999px;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer;background:transparent;color:#c9cbd1}#gwmAsk button[data-a=yes]{background:#fff;color:#17181c}";
  D.head.appendChild(s);
  ["pointerdown","keydown"].forEach(function(n){D.addEventListener(n,unlock,{passive:true,capture:true})});
  subscribe();setTimeout(askCard,2500);refresh();
  try{sb.channel("gwm-live-"+uid).on("postgres_changes",{event:"INSERT",schema:"public",table:"chat_messages"},function(p){incoming(p.new)})
    .on("postgres_changes",{event:"UPDATE",schema:"public",table:"chat_messages"},soon).subscribe()}catch(e){}
  var hz=0;setInterval(function(){if(!D.hidden||++hz%3===0)refresh()},45000); /* tab latar tetap ikut segar, lebih jarang */ /* pesan hilang setelah 10 menit: angka ikut turun */
  D.addEventListener("visibilitychange",function(){if(!D.hidden){refresh();subscribe()}});
  try{W.addEventListener("online",refresh);W.addEventListener("focus",soon)}catch(e){}
  if("serviceWorker" in N)N.serviceWorker.addEventListener("message",function(e){var d=e.data||{};
    if(d.type==="gwm-chat-ping"&&e.ports[0])e.ports[0].postMessage(ready()&&!D.hidden);
    if(d.type==="gwm-push-changed")subscribe(true)})}
function boot(){
  if(!W.sb)return;
  /* Keluar akun: hapus dulu perangkat ini dari daftar notifikasi pesan, selagi sesi masih berlaku. */
  var out=sb.auth.signOut.bind(sb.auth);
  sb.auth.signOut=function(a){var o=get(KEY);me="";
    var rm=o?Promise.resolve(sb.rpc("chat_push_remove",{p_endpoint:o.endpoint})).then(function(r){if(!r.error)set(KEY,null)}):Promise.resolve();
    return Promise.race([rm,new Promise(function(r){setTimeout(r,3000)})]).catch(function(){}).then(function(){return out(a)})};
  sb.auth.getSession().then(function(r){var s=r.data&&r.data.session;if(s)start(s.user.id)})}
function load(src,cb){var s=D.createElement("script");s.src=src;s.onload=cb;D.head.appendChild(s)}
if(!token()){if(get(KEY))drop();return} /* sesi berakhir tanpa lewat tombol Keluar */
if(W.sb)boot();
else if(C.SUPABASE_URL){var gq=Promise.resolve(),gl=function(n,t,fn){var r=gq.then(function(){return fn()},function(){return fn()});gq=r.catch(function(){});return r};
  var make=function(){W.sb=W.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY,{auth:{lock:gl}});boot()};
  W.supabase?make():load("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js",make)}
})();
