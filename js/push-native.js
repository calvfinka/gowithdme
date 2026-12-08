/* Notifikasi untuk aplikasi Android native (Capacitor + Firebase). Di peramban biasa berkas ini tidak berbuat apa-apa.
   Web Push tidak ada di WebView, jadi aplikasi mendaftar ke FCM; token disimpan lewat push_save yang SAMA dengan Web Push,
   dengan endpoint penanda https://fcm.native.invalid/<token> (lihat supabase/functions/push-digest/fcm.js).
   Channel "gwm_high" (importance 5) membuat Android memunculkan notifikasi sebagai pop-up melayang.
   Diuji di tests/push-native.test.mjs. */
(function(){
var W=window,PREFIX="https://fcm.native.invalid/",CHANNEL="gwm_high",TOK="gwm_ntoken",PREF="gwm_npref";

function cap(){return W.Capacitor||null}
function plugin(){var c=cap();return c&&c.Plugins&&c.Plugins.PushNotifications||null}
function available(){
  var c=cap();
  try{return!!(c&&c.isNativePlatform&&c.isNativePlatform()&&(!c.getPlatform||c.getPlatform()==="android")&&plugin())}catch(e){return false}
}
function store(){try{return W.localStorage}catch(e){return null}}
function get(k){var s=store();try{return s?s.getItem(k):null}catch(e){return null}}
function set(k,v){var s=store();if(!s)return;try{v==null?s.removeItem(k):s.setItem(k,v)}catch(e){}}

function endpoint(){var t=get(TOK);return t?PREFIX+t:""}
function safeUrl(u){ /* hanya halaman situs sendiri */
  try{var t=new URL(String(u||""),W.location.href);return t.origin===W.location.origin?t.href:""}catch(e){return""}
}

/* izin -> token FCM. Galat: Error("denied" | "dismissed" | "timeout" | pesan plugin) */
function register(){
  var PN=plugin();
  if(!PN)return Promise.reject(new Error("unavailable"));
  return PN.checkPermissions().then(function(p){return p&&p.receive==="granted"?p:PN.requestPermissions()}).then(function(p){
    if(!p||p.receive!=="granted")throw new Error(p&&p.receive==="denied"?"denied":"dismissed");
    return new Promise(function(res,rej){
      var hs=[],done=false,t=setTimeout(function(){fin(new Error("timeout"))},15000);
      function fin(e,tok){
        if(done)return;done=true;clearTimeout(t);
        hs.forEach(function(h){try{h&&h.remove&&h.remove()}catch(x){}});
        if(e)rej(e);else{set(TOK,tok);res(tok)}
      }
      Promise.resolve(PN.addListener("registration",function(x){fin(null,x&&x.value)})).then(function(h){hs.push(h);if(done)h.remove()});
      Promise.resolve(PN.addListener("registrationError",function(x){fin(new Error((x&&x.error)||"register"))})).then(function(h){hs.push(h);if(done)h.remove()});
      PN.register();
    });
  });
}

/* token + pilihan pengguna -> argumen push_save (sama bentuknya dengan IB_PushCore.payload). Null bila kota tak dikenal. */
function payload(token,opt,geo,lang){
  var P=W.IB_PushCore;
  if(!P||!token||!/^[\w:.-]{20,600}$/.test(token))return null;
  var city=P.canonCity(opt&&opt.city,geo);if(!city)return null;
  var r=P.radius(opt.radius);
  return{
    p_endpoint:PREFIX+token,p_p256dh:"native-fcm-p256dh-placeholder",p_auth:"native-fcm-auth",
    p_city:city,p_radius:r,p_cities:P.nearby(city,r,geo),p_categories:P.categories(opt.categories),p_lang:lang==="en"?"en":"id"
  };
}

function remember(uid,prefs){set(PREF,JSON.stringify({uid:uid,city:prefs.city,radius:prefs.radius,categories:prefs.categories}))}
function recall(){try{return JSON.parse(get(PREF)||"null")}catch(e){return null}}
function forget(){set(TOK,null);set(PREF,null)}

function unregister(){
  var PN=plugin();
  try{return Promise.resolve(PN&&PN.unregister?PN.unregister():null).catch(function(){})}catch(e){return Promise.resolve()}
}

/* Pemulihan senyap: token FCM bisa berganti. Hanya bila pengguna login, izin sudah diberikan, dan pernah mengaktifkan di akun ini.
   Tidak pernah meminta izin baru. */
function sync(){
  var PN=plugin(),P=W.IB_PushCore,GEO=W.IB_GEO||{},LANG=W.document&&W.document.documentElement.lang==="en"?"en":"id";
  if(!available()||!W.sb||!P)return Promise.resolve("skip");
  var prefs=recall();if(!prefs)return Promise.resolve("none");
  return W.sb.auth.getSession().then(function(r){
    var uid=r&&r.data&&r.data.session&&r.data.session.user?r.data.session.user.id:"";
    if(!uid||prefs.uid!==uid)return"none";
    return PN.checkPermissions().then(function(p){
      if(!p||p.receive!=="granted")return"none";
      var old=get(TOK);
      return register().then(function(tok){
        if(tok===old)return"same";
        var pl=payload(tok,prefs,GEO,LANG);if(!pl)return"none";
        return W.sb.rpc("push_save",pl).then(function(x){
          if(x&&x.error)return"error";
          if(old)W.sb.rpc("push_remove",{p_endpoint:PREFIX+old}).then(function(){},function(){});
          return"saved";
        });
      });
    });
  }).catch(function(){return"error"});
}

function init(){
  if(!available())return;
  var PN=plugin();
  /* channel prioritas tinggi: tanpa ini Android bisa menaruh notifikasi diam-diam di bayangan notifikasi */
  try{PN.createChannel({id:CHANNEL,name:"GoWithDME",description:"Konser baru, pengingat, dan pesan",importance:5,visibility:1,vibration:true,lights:true,lightColor:"#0E5A46"})}catch(e){}
  /* notifikasi diketuk -> buka halaman tujuannya */
  try{PN.addListener("pushNotificationActionPerformed",function(a){
    var d=a&&a.notification&&a.notification.data||{},u=safeUrl(d.url);
    if(u&&u!==W.location.href)W.location.href=u;
  })}catch(e){}
  /* aplikasi sedang terbuka: Android tidak menampilkan notifikasi sistem, jadi beri tahu lewat toast */
  try{PN.addListener("pushNotificationReceived",function(n){
    var t=[n&&n.title,n&&n.body].filter(Boolean).join(" · ");
    if(t&&typeof W.toast==="function")W.toast(t);
  })}catch(e){}
  setTimeout(sync,3000);
}

W.IB_PushNative={available:available,register:register,payload:payload,endpoint:endpoint,remember:remember,forget:forget,unregister:unregister,sync:sync,init:init,safeUrl:safeUrl,PREFIX:PREFIX};
if(W.document&&W.document.readyState==="complete")init();
else if(W.addEventListener)W.addEventListener("load",init);
})();
