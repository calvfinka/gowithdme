/* Menjaga langganan notifikasi tetap hidup tanpa pengguna melakukan apa-apa. Dimuat di semua halaman (tools/build.py).
   Masalah yang diatasi: peramban kadang mengganti/membuang langganan push (kunci diputar, data situs dibersihkan sebagian, kunci VAPID
   situs berganti). Server lalu mengirim ke alamat mati dan notifikasi berhenti diam-diam sampai pengguna menekan Aktifkan lagi di Profil.
   Cara kerja: tiap halaman dibuka (pengguna login + izin notifikasi sudah diberikan + pernah mengaktifkan di akun ini), bandingkan langganan
   di peramban dengan yang tercatat; bila hilang/berganti/tak ada di server, buat ulang dan simpan lewat push_save, lalu buang alamat lama.
   Pilihan (kota, jangkauan, jenis) diingat di localStorage perangkat ini, per akun. Tidak ada koordinat. Tidak pernah meminta izin baru.
   Keputusan ada di IB_PushCore.plan (diuji di tests/push-core.test.mjs); berkas ini hanya menjalankannya (tests/push-sync.test.mjs). */
(function(){
var W=window,busy=false;

function store(){try{return W.localStorage}catch(e){return null}}
function read(){var s=store();if(!s)return null;try{return s.getItem(W.IB_PushCore.STORE_KEY)}catch(e){return null}}
function write(o){var s=store();if(!s)return;try{s.setItem(W.IB_PushCore.STORE_KEY,JSON.stringify(o))}catch(e){}}
function wipe(){var s=store();if(!s)return;try{s.removeItem(W.IB_PushCore.STORE_KEY)}catch(e){}}
function after(ms){return new Promise(function(res){setTimeout(function(){res(null)},ms)})}

function env(){
  var n=W.navigator,P=W.IB_PushCore;
  return{
    secure:W.isSecureContext===true,hasSW:"serviceWorker" in n,hasPush:"PushManager" in W,hasNotif:"Notification" in W,
    ua:n.userAgent,platform:n.platform,maxTouchPoints:n.maxTouchPoints,
    standalone:(W.matchMedia&&W.matchMedia("(display-mode: standalone)").matches)||n.standalone===true,
    permission:"Notification" in W?W.Notification.permission:"default"
  };
}
function userId(){
  return W.sb.auth.getSession().then(function(r){var s=r&&r.data&&r.data.session;return s&&s.user?s.user.id:""},function(){return ""});
}
function getSub(){
  return Promise.race([W.navigator.serviceWorker.ready,after(4000)]).then(function(reg){
    if(!reg)return null;
    return reg.pushManager.getSubscription().then(function(sub){return{reg:reg,sub:sub}});
  });
}

/* Ingat pilihan pengguna di perangkat ini. Dipanggil push.js setelah simpan berhasil. */
function remember(prefs,endpoint){
  if(!W.sb||!W.IB_PushCore)return Promise.resolve();
  return userId().then(function(uid){
    if(!uid)return;
    write({uid:uid,endpoint:endpoint||"",city:prefs.city,radius:prefs.radius,categories:prefs.categories,ts:Date.now()});
  }).catch(function(){});
}
function forget(){wipe()}

/* Satu putaran pemeriksaan. Hasil: {act, saved} untuk diuji/dicatat; tidak pernah melempar galat. */
function run(opt){
  var P=W.IB_PushCore,C=W.IB_CONFIG||{},GEO=W.IB_GEO||{},LANG=W.document&&W.document.documentElement.lang==="en"?"en":"id";
  var done=function(act,saved){busy=false;return{act:act,saved:!!saved}};
  if(busy||!P||!W.sb||!W.navigator||!P.support(env()).ok)return Promise.resolve({act:"skip",saved:false});
  var key=P.keyBytes(C.VAPID_PUBLIC_KEY);
  if(!key)return Promise.resolve({act:"skip",saved:false});
  busy=true;
  var force=!!(opt&&opt.force);
  return userId().then(function(uid){
    if(!uid)return done("none");
    var prefs=P.parseStore(read(),GEO);
    if(prefs&&prefs.uid!==uid)prefs=null;           /* pilihan akun lain di perangkat ini tidak dipakai */
    return getSub().then(function(x){
      if(!x)return done("none");
      var sub=x.sub?{endpoint:x.sub.endpoint,keyOk:P.sameKey(x.sub.options&&x.sub.options.applicationServerKey,key)}:null;
      var check=force||P.checkDue(prefs&&prefs.ts,Date.now());
      /* Tanya server hanya bila perlu: sudah waktunya cek, atau belum punya pilihan tersimpan (pengguna lama: ambil dari barisnya) */
      var q=(sub&&(check||!prefs))
        ?W.sb.from("push_subscriptions").select("city,radius_km,categories").eq("endpoint",sub.endpoint).maybeSingle()
          .then(function(r){return r&&!r.error?r:null},function(){return null})
        :Promise.resolve(null);
      return q.then(function(r){
        var serverRow=null;
        if(r){
          serverRow=!!r.data;
          if(!prefs&&r.data){           /* pengguna lama: catat pilihannya sekarang supaya bisa dipulihkan nanti */
            prefs=P.parseStore({uid:uid,endpoint:sub.endpoint,city:r.data.city,radius:r.data.radius_km,categories:r.data.categories,ts:Date.now()},GEO);
            if(prefs)write(prefs);
          }
        }
        var d=P.plan({uid:uid,perm:W.Notification.permission,prefs:prefs,sub:sub,serverRow:serverRow});
        if(d.act==="none"){
          if(prefs&&check&&serverRow===true)write({uid:uid,endpoint:sub.endpoint,city:prefs.city,radius:prefs.radius,categories:prefs.categories,ts:Date.now()});
          return done("none");
        }
        return apply(d,x,sub,prefs,key,uid,P,GEO,LANG).then(function(ok){return done(d.act,ok)});
      });
    });
  }).catch(function(){return done("error")});
}

function apply(d,x,sub,prefs,key,uid,P,GEO,LANG){
  var make;
  if(d.act==="save")make=Promise.resolve(x.sub);
  else if(d.act==="resubscribe")make=x.sub.unsubscribe().then(function(){return x.reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})});
  else make=x.reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  return make.then(function(ns){
    var p=P.payload(ns.toJSON(),{city:prefs.city,radius:prefs.radius,categories:prefs.categories},GEO,LANG);
    if(!p)return false;
    return W.sb.rpc("push_save",p).then(function(r){
      if(r&&r.error)return false;
      write({uid:uid,endpoint:ns.endpoint,city:prefs.city,radius:prefs.radius,categories:prefs.categories,ts:Date.now()});
      /* alamat lama sudah tidak dipakai: bersihkan barisnya (gagal di sini tidak fatal, server membuangnya sendiri saat 404/410) */
      if(d.removeOld&&d.removeOld!==ns.endpoint)return W.sb.rpc("push_remove",{p_endpoint:d.removeOld}).then(function(){return true},function(){return true});
      return true;
    });
  }).catch(function(){return false});
}

/* Pengukuran: pengguna tiba lewat ketukan notifikasi (alamat berisi ?src=push). Catat satu kali (server membatasi satu per pengguna per hari),
   lalu hapus penanda dari alamat supaya tidak ikut tersalin/dibagikan. Tanpa login: hanya penandanya dibuang. Tidak pernah melempar galat. */
function tap(){
  var L=W.location,H=W.history;
  if(!L||!/[?&]src=push(&|$)/.test(L.search||""))return Promise.resolve("no");
  try{
    if(H&&H.replaceState){
      var q=L.search.replace(/([?&])src=push(&|$)/,function(m,a,b){return b?a:""});
      H.replaceState(null,"",L.pathname+(q==="?"?"":q)+(L.hash||""));
    }
  }catch(e){}
  if(!W.sb)return Promise.resolve("skip");
  return userId().then(function(uid){
    if(!uid)return "anon";
    return W.sb.rpc("push_track_tap").then(function(r){return r&&r.error?"error":"ok"},function(){return "error"});
  }).catch(function(){return "error"});
}

W.IB_PushSync={run:run,tap:tap,remember:remember,forget:forget};

/* Notifikasi pesan (badge, bunyi, daftar push) ada di chat-live.js; dimuat dari sini supaya tidak perlu mengubah HTML tiap halaman. */
try{var me=W.document.currentScript;if(me&&me.src){var cl=W.document.createElement("script");cl.src=me.src.replace(/push-sync\.js.*$/,"chat-live.js?v=1");W.document.head.appendChild(cl)}}catch(e){}

/* Jalan otomatis: sesaat setelah halaman siap (tidak mengganggu pemuatan), dan saat service worker memberi tahu langganan berubah. */
function start(){tap();after(3000).then(function(){return run()})}
if(W.document&&W.document.readyState==="complete")start();
else if(W.addEventListener)W.addEventListener("load",start);
if(W.navigator&&W.navigator.serviceWorker&&W.navigator.serviceWorker.addEventListener){
  W.navigator.serviceWorker.addEventListener("message",function(ev){
    if(ev&&ev.data&&ev.data.type==="gwm-push-changed")run({force:true});
  });
}
})();
