/* Menyinkronkan event tersimpan (ib_saved) ke server untuk pengguna yang login, supaya pengingat "event tersimpanmu mulai besok"
   bisa dikirim (supabase/notifikasi_lanjutan.sql). Tanpa login: tidak melakukan apa-apa, simpanan tetap di perangkat.
   Tidak meminta izin apa pun dan tidak mengirim lokasi. Gagal (tabel belum dipasang, jaringan) = diam, tidak mengganggu halaman.
   Logika murni: js/saved-sync-core.js. Pemicu perubahan: event "ib:saved" (dipancarkan app.js dan profil.js). */
(function(){
"use strict";
var W=window,K=W.IB_SavedCore,KEY="ib_saved";
if(!K)return;

var known=null,busy=false,again=false,timer=0,off=false;

function readLocal(){try{var a=JSON.parse(W.localStorage.getItem(KEY)||"[]");return Array.isArray(a)?a.map(String):[]}catch(e){return[]}}
function writeLocal(ids){try{W.localStorage.setItem(KEY,JSON.stringify(ids))}catch(e){}}
function signedIn(){
  if(!W.sb||!W.sb.auth)return Promise.resolve(false);
  return W.sb.auth.getSession().then(function(r){return!!(r&&r.data&&r.data.session&&r.data.session.user)},function(){return false});
}
function rpcAll(name,ids){
  return K.chunks(ids).reduce(function(p,c){
    return p.then(function(){return W.sb.rpc(name,{p_ids:c}).then(function(r){if(r&&r.error)throw r.error})});
  },Promise.resolve());
}

/* Pertama kali (dan saat login): gabungkan simpanan perangkat dengan server. */
function initial(){
  if(off||busy)return Promise.resolve();
  busy=true;
  return signedIn().then(function(ok){
    if(!ok){known=null;return}
    return W.sb.from("event_saved").select("event_id").limit(500).then(function(r){
      if(r.error)throw r.error;
      var server=(r.data||[]).map(function(x){return x.event_id});
      var m=K.merge(readLocal(),server);
      if(m.changed){writeLocal(m.ids);try{W.document.dispatchEvent(new CustomEvent("ib:saved-merge",{detail:{ids:m.ids}}))}catch(e){}}
      known=K.uuids(server);
      return rpcAll("saved_add",m.toAdd).then(function(){known=K.uuids(known.concat(m.toAdd))});
    });
  }).catch(function(){off=true}).then(function(){busy=false});
}

/* Perubahan berikutnya: kirim selisihnya saja. */
function push(){
  if(off||busy){again=true;return}
  if(known===null){initial();return}
  busy=true;
  var next=K.uuids(readLocal()),d=K.diff(known,next);
  var job=Promise.resolve();
  if(d.add.length)job=job.then(function(){return rpcAll("saved_add",d.add)});
  if(d.remove.length)job=job.then(function(){return rpcAll("saved_remove",d.remove)});
  job.then(function(){known=next})
    .catch(function(){})
    .then(function(){busy=false;if(again){again=false;push()}});
}
function later(){clearTimeout(timer);timer=setTimeout(push,1200)}

W.document.addEventListener("ib:saved",later);
if(W.sb&&W.sb.auth&&W.sb.auth.onAuthStateChange)W.sb.auth.onAuthStateChange(function(ev){if(ev==="SIGNED_IN"){known=null;off=false;setTimeout(initial,800)}});
(W.requestIdleCallback||function(f){return setTimeout(f,2500)})(function(){setTimeout(initial,1500)});
})();
