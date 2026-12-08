/* Kartu "Notifikasi konser" di Profil (hanya profil sendiri). Pengguna memilih kota, jangkauan, dan jenis acara, lalu menekan tombol.
   Izin notifikasi baru diminta SETELAH tombol ditekan. Langganan disimpan lewat RPC push_save (supabase/schema_push.sql).
   Koordinat tidak dikirim: hanya nama kota dalam jangkauan. Butuh VAPID_PUBLIC_KEY di js/config.js; kosong = kartu disembunyikan. */
(function(){
var tr=window.IB_T||function(k){return k},P=window.IB_PushCore,C=window.IB_CONFIG||{};
var GEO=window.IB_GEO||{},REG=window.IB_REGIONS||{},LANG=document.documentElement.lang==="en"?"en":"id";

function env(){
  var n=navigator;
  return{
    secure:window.isSecureContext===true,
    hasSW:"serviceWorker" in n,
    hasPush:"PushManager" in window,
    hasNotif:"Notification" in window,
    ua:n.userAgent,platform:n.platform,maxTouchPoints:n.maxTouchPoints,
    standalone:(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||n.standalone===true,
    permission:"Notification" in window?Notification.permission:"default"
  };
}
function catLabel(c){var v=tr("cat_"+c);return v&&v!=="cat_"+c?v.replace(/^[^\w\s]+\s*/,""):c}
function timeout(ms){return new Promise(function(res){setTimeout(function(){res(null)},ms)})}

function cityOptions(sel){
  var h='<option value=""'+(sel?"":" selected")+' disabled>'+esc(tr("pf_push_pick"))+'</option>';
  Object.keys(REG).forEach(function(p){
    var cs=(REG[p]||[]).filter(function(c){return GEO[c]});
    if(!cs.length)return;
    h+='<optgroup label="'+esc(window.IB_PROV?IB_PROV(p):p)+'">'+cs.map(function(c){
      return'<option value="'+esc(c)+'"'+(c===sel?" selected":"")+'>'+esc(c)+'</option>';
    }).join("")+'</optgroup>';
  });
  return h;
}

function mount(el,o){
  if(!el)return;
  var profile=(o&&o.profile)||{};
  if(!P||!window.sb||!P.keyBytes(C.VAPID_PUBLIC_KEY)){el.hidden=true;return}
  var NAT=!!(window.IB_PushNative&&IB_PushNative.available());   /* aplikasi Android native: FCM, bukan Web Push */
  var st={phase:"loading",reason:"",saved:null,busy:false,city:P.canonCity(profile.city,GEO),radius:P.DEFAULT_RADIUS,cats:P.DEFAULT_CATS.slice()};

  function head(){return'<div class="pf-card-hd"><h2>'+esc(tr("pf_push_h"))+'</h2></div><p class="meta">'+esc(tr("pf_push_sub"))+'</p>'}

  function form(on){
    var h='<div class="pf-push-form">';
    h+='<label class="pf-push-f"><span>'+esc(tr("pf_push_city"))+'</span><select id="pfPushCity">'+cityOptions(st.city)+'</select></label>';
    h+='<label class="pf-push-f"><span>'+esc(tr("pf_push_radius"))+'</span><select id="pfPushRad">'+P.RADII.map(function(r){
      return'<option value="'+r+'"'+(r===st.radius?" selected":"")+'>'+esc(r?tr("pf_push_rn",{n:r}):tr("pf_push_r0"))+'</option>';
    }).join("")+'</select></label>';
    h+='<fieldset class="pf-push-f pf-push-cats"><legend>'+esc(tr("pf_push_cats"))+'</legend>'+P.CATS.map(function(c){
      return'<label class="pf-push-cat"><input type="checkbox" data-cat="'+c+'"'+(st.cats.indexOf(c)>=0?" checked":"")+'><span>'+esc(catLabel(c))+'</span></label>';
    }).join("")+'</fieldset>';
    h+='</div>';
    if(on){
      var n=(st.saved&&st.saved.cities||[]).length;
      h+='<p class="pf-push-state" role="status">'+esc(tr(st.saved&&st.saved.radius_km?"pf_push_active_r":"pf_push_active",{city:st.saved&&st.saved.city||st.city,n:n}))+'</p>';
      h+='<div class="row"><button class="btn pri sm" type="button" data-p="save"'+(st.busy?" disabled":"")+'>'+esc(tr("pf_push_save"))+'</button>'
        +'<button class="btn ghost sm" type="button" data-p="off"'+(st.busy?" disabled":"")+'>'+esc(tr("pf_push_off"))+'</button></div>'
        +(NAT?'':'<div class="row"><button class="btn ghost sm" type="button" data-p="test"'+(st.busy?" disabled":"")+'>'+esc(tr("pf_push_test"))+'</button></div>');
    }else{
      h+='<div class="row"><button class="btn pri sm" type="button" data-p="on"'+(st.busy?" disabled":"")+'>'+esc(tr("pf_push_on"))+'</button></div>';
    }
    return h+'<p class="meta pf-push-note">'+esc(tr("pf_push_note"))+'</p>';
  }

  function render(){
    var h=head();
    if(st.phase==="loading")h+='<div class="sk" style="height:96px;margin-top:10px"></div>';
    else if(st.phase==="blocked")h+='<p class="pf-push-state warn" role="status">'+esc(tr("pf_push_"+st.reason))+'</p>';
    else h+=form(st.phase==="on");
    el.hidden=false;el.innerHTML=h;
  }

  function read(){
    var c=el.querySelector("#pfPushCity"),r=el.querySelector("#pfPushRad");
    if(c)st.city=c.value;if(r)st.radius=P.radius(r.value);
    st.cats=[].map.call(el.querySelectorAll("[data-cat]:checked"),function(x){return x.dataset.cat});
  }

  function getSub(){
    return navigator.serviceWorker.ready.then(function(reg){return reg.pushManager.getSubscription().then(function(s){return{reg:reg,sub:s}})});
  }

  function saveNative(){
    read();
    if(!st.city){toast(tr("pf_push_pick"));return}
    if(!st.cats.length){toast(tr("pf_push_nocat"));return}
    st.busy=true;render();
    var N=IB_PushNative,old=N.endpoint();
    N.register().then(function(tok){
      var p=N.payload(tok,{city:st.city,radius:st.radius,categories:st.cats},GEO,LANG);
      if(!p)throw new Error("payload");
      return sb.rpc("push_save",p).then(function(r){
        if(r.error)throw r.error;
        if(old&&old!==p.p_endpoint)sb.rpc("push_remove",{p_endpoint:old}).then(function(){},function(){});
        var was=st.phase==="on";
        st.saved={city:p.p_city,radius_km:p.p_radius,categories:p.p_categories,cities:p.p_cities};
        return sb.auth.getSession().then(function(x){
          var u=x&&x.data&&x.data.session&&x.data.session.user;
          if(u)N.remember(u.id,{city:p.p_city,radius:p.p_radius,categories:p.p_categories});
        }).catch(function(){}).then(function(){st.phase="on";st.busy=false;render();toast(tr(was?"pf_push_saved":"pf_push_ok"))});
      });
    }).catch(function(e){
      st.busy=false;
      var m=e&&e.message;
      if(m==="denied"){st.phase="blocked";st.reason="denied"}
      else if(m==="dismissed"){st.phase="off";toast(tr("pf_push_dismissed"))}
      render();
      if(m!=="denied"&&m!=="dismissed")toast(tr("pf_push_err"));
    });
  }

  function save(){
    if(NAT)return saveNative();
    read();
    if(!st.city){toast(tr("pf_push_pick"));return}
    if(!st.cats.length){toast(tr("pf_push_nocat"));return}
    st.busy=true;render();
    var asked=Notification.permission==="granted"?Promise.resolve("granted"):Notification.requestPermission();
    asked.then(function(perm){
      if(perm!=="granted"){st.busy=false;if(perm==="denied"){st.phase="blocked";st.reason="denied"}else{st.phase="off";toast(tr("pf_push_dismissed"))}render();return}
      return getSub().then(function(x){
        var key=P.keyBytes(C.VAPID_PUBLIC_KEY);
        function subscribeNew(){return x.reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})}
        if(!x.sub)return subscribeNew();
        /* langganan lama dibuat dengan kunci VAPID lain -> buang, buat baru (kalau tidak, server menolak dengan 403) */
        var cur=x.sub.options&&x.sub.options.applicationServerKey;
        if(cur){
          var a=new Uint8Array(cur),same=a.length===key.length;
          for(var i=0;same&&i<a.length;i++)if(a[i]!==key[i])same=false;
          if(!same)return x.sub.unsubscribe().then(subscribeNew);
        }
        return x.sub;
      }).then(function(sub){
        var p=P.payload(sub.toJSON(),{city:st.city,radius:st.radius,categories:st.cats},GEO,LANG);
        if(!p)throw new Error("payload");
        return sb.rpc("push_save",p).then(function(r){
          if(r.error)throw r.error;
          var was=st.phase==="on";
          st.saved={city:p.p_city,radius_km:p.p_radius,categories:p.p_categories,cities:p.p_cities};
          if(window.IB_PushSync)IB_PushSync.remember({city:p.p_city,radius:p.p_radius,categories:p.p_categories},p.p_endpoint);
          st.phase="on";st.busy=false;render();
          toast(tr(was?"pf_push_saved":"pf_push_ok"));
        });
      });
    }).catch(function(e){
      st.busy=false;render();
      toast(e&&e.message&&/row-level|permission|policy/i.test(e.message)?tr("pf_push_err"):(window.friendlyErr?friendlyErr(e):tr("pf_push_err")));
    });
  }

  function offNative(){
    st.busy=true;render();
    var N=IB_PushNative,ep=N.endpoint();
    Promise.resolve(ep?sb.rpc("push_remove",{p_endpoint:ep}):null).catch(function(){}).then(function(){return N.unregister()}).then(function(){
      N.forget();st.saved=null;st.phase="off";st.busy=false;render();toast(tr("pf_push_done"));
    });
  }

  function off(){
    if(NAT)return offNative();
    st.busy=true;render();
    getSub().then(function(x){
      var ep=x.sub&&x.sub.endpoint;
      return(x.sub?x.sub.unsubscribe():Promise.resolve()).then(function(){
        return ep?sb.rpc("push_remove",{p_endpoint:ep}):null;   /* gagal di sini tidak fatal: server membuang langganan mati sendiri */
      });
    }).catch(function(){}).then(function(){
      if(window.IB_PushSync)IB_PushSync.forget();
      st.saved=null;st.phase="off";st.busy=false;render();toast(tr("pf_push_done"));
    });
  }

  /* Uji lokal: menampilkan notifikasi lewat service worker TANPA server. Membuktikan izin, service worker, ikon, bunyi/getar, dan ketukan -> buka halaman. */
  function test(){
    getSub().then(function(x){
      var go=new URL("event?src=local",location.href).href;
      return x.reg.showNotification(tr("pf_push_test_t"),{
        body:tr("pf_push_test_b"),tag:"gwm-local-test",renotify:true,vibrate:[220,90,220],timestamp:Date.now(),
        icon:new URL("../assets/icon-192.png",location.href).href,badge:new URL("../assets/badge-96.png",location.href).href,
        data:{url:go}
      });
    }).then(function(){toast(tr("pf_push_test_ok"))},function(){toast(tr("pf_push_test_err"))});
  }

  el.onclick=function(ev){
    var b=ev.target.closest("[data-p]");if(!b||st.busy)return;
    if(b.dataset.p==="off")off();else if(b.dataset.p==="test")test();else save();
  };

  function applyRow(row){
    if(row){
      st.saved=row;st.phase="on";
      st.city=P.canonCity(row.city,GEO)||st.city;st.radius=P.radius(row.radius_km);st.cats=P.categories(row.categories);
    }else st.phase="off";
    render();
  }

  if(NAT){   /* aplikasi native: tanpa PushManager/Notification, status dibaca dari token yang tersimpan */
    render();
    var nep=IB_PushNative.endpoint();
    Promise.resolve(nep?sb.from("push_subscriptions").select("city,radius_km,categories,cities").eq("endpoint",nep).maybeSingle()
      .then(function(r){return r&&!r.error?r.data:null},function(){return null}):null).catch(function(){return null}).then(applyRow);
    return;
  }

  var sup=P.support(env());
  if(!sup.ok){st.phase="blocked";st.reason=sup.reason;render();return}
  render();
  Promise.race([getSub(),timeout(4000)]).then(function(x){
    if(!x||!x.sub||Notification.permission!=="granted")return null;
    return sb.from("push_subscriptions").select("city,radius_km,categories,cities").eq("endpoint",x.sub.endpoint).maybeSingle()
      .then(function(r){return r&&!r.error?r.data:null},function(){return null});
  }).catch(function(){return null}).then(applyRow);
}

window.IB_Push={mount:mount};
})();
