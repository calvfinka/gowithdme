/* Logika murni halaman /developers (tanpa DOM, bisa dites dengan node --test). Dipakai js/developers.js. */
(function(root){
"use strict";
var SCOPES=["events:read","mountains:read","artists:read"];
var RE_URL=/^https:\/\/[^\s]{4,200}$/;
var RE_EMAIL=/^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/i;
var RE_CHAN=/^(\+?[0-9][0-9 \-]{7,18}|@[A-Za-z0-9_]{5,32})$/;

/* Cermin aturan api_app_submit di database. Mengembalikan {ok, field, key} (key = kunci teks i18n) atau {ok:true, v:<nilai bersih>}. */
function validate(f){
  var v={
    name:String(f.name==null?"":f.name).trim(),
    url:String(f.url==null?"":f.url).trim(),
    purpose:String(f.purpose==null?"":f.purpose).trim(),
    cname:String(f.cname==null?"":f.cname).trim(),
    email:String(f.email==null?"":f.email).trim().toLowerCase(),
    chan:String(f.chan==null?"":f.chan).trim(),
    est:Number(f.est),
    scopes:(f.scopes||[]).filter(function(s,i,a){return SCOPES.indexOf(s)>=0&&a.indexOf(s)===i})
  };
  if(v.name.length<3||v.name.length>60)return{ok:false,field:"name",key:"dvj_e_name"};
  if(!RE_URL.test(v.url))return{ok:false,field:"url",key:"dvj_e_url"};
  if(v.purpose.length<40||v.purpose.split(/\s+/).length<6)return{ok:false,field:"purpose",key:"dvj_e_purpose_min"};
  if(v.purpose.length>500)return{ok:false,field:"purpose",key:"dvj_e_purpose_max"};
  if(v.cname.length<2||v.cname.length>80)return{ok:false,field:"cname",key:"dvj_e_cname"};
  if(!RE_EMAIL.test(v.email))return{ok:false,field:"email",key:"dvj_e_email"};
  if(!RE_CHAN.test(v.chan))return{ok:false,field:"chan",key:"dvj_e_chan"};
  if(!isFinite(v.est)||Math.floor(v.est)!==v.est||v.est<1||v.est>1000000)return{ok:false,field:"est",key:"dvj_e_est"};
  if(!v.scopes.length)return{ok:false,field:"scopes",key:"dvj_e_scopes"};
  return{ok:true,v:v};
}

/* Status kunci: "active" | "revoked" | "expired". */
function keyState(k,now){
  if(k.revoked_at)return"revoked";
  if(k.expires_at&&new Date(k.expires_at).getTime()<=(now==null?Date.now():now))return"expired";
  return"active";
}
function activeCount(keys,now){return(keys||[]).filter(function(k){return keyState(k,now)==="active"}).length}

/* Hanya aplikasi berstatus approved yang boleh menerbitkan kunci, maksimal 2 kunci aktif (sama dengan api_key_issue). */
function canIssue(app,keys,now){return!!app&&app.status==="approved"&&activeCount(keys,now)<2}

/* Tampilan awalan kunci: db menyimpan 8 karakter setelah gwd_live_. */
function prefixLabel(p){return"gwd_live_"+String(p||"")+"…"}

/* Kunci hanya boleh disalin bila berbentuk gwd_live_ + 48 heks. */
function looksLikeKey(k){return/^gwd_live_[0-9a-f]{48}$/.test(String(k||""))}

/* Pemakaian satu kunci dari hasil api_usage_mine: days = 7 angka (terlama dulu), date = "YYYY-MM-DD" hari ini (WIB). */
function usageView(u,keyId){
  var raw=(u&&u.keys&&u.keys[keyId])||[],end=Date.parse(((u&&u.today)||"")+"T00:00:00Z"),days=[],i;
  if(!isFinite(end))return null;
  for(i=0;i<7;i++)days.push({date:new Date(end-(6-i)*864e5).toISOString().slice(0,10),n:Number(raw[i])||0});
  return{days:days,today:days[6].n,week:days.reduce(function(s,d){return s+d.n},0),max:Math.max.apply(null,days.map(function(d){return d.n}))};
}

/* Contoh kode. Selalu memakai placeholder: fungsi ini tidak menerima kunci sama sekali. */
var PLACEHOLDER="gwd_live_...";
var ENDPOINTS=["/ping","/events","/mountains","/cities","/categories","/artists/top"];
var PAGED={"/events":1,"/mountains":1,"/artists/top":1};
function example(lang,base,path){
  var url=base+path+(PAGED[path]?"?limit=5":"");
  if(lang==="curl")return'curl "'+url+'" \\\n  -H "Authorization: Bearer '+PLACEHOLDER+'"';
  return'const res = await fetch("'+url+'", {\n  headers: { Authorization: "Bearer '+PLACEHOLDER+'" }\n});\nconst body = await res.json();\nif (!res.ok) console.error(res.status, body.error.reason, body.error.message);\nelse console.log(body);';
}

/* Contoh hasil jawaban. Bentuk mengikuti supabase/functions/api (dan fungsi SQL-nya); isinya data karangan. */
function sample(path){
  var meta={api_version:"v1",source:"GoWithDME",
    attribution:{required:true,text:"Sumber data: GoWithDME (gowithdme.com)",text_en:"Data source: GoWithDME (gowithdme.com)",url:"https://gowithdme.com"},
    terms:"https://docs.gowithdme.com/developer/api-event/"};
  function m(x){for(var k in x)meta[k]=x[k];return meta}
  var o;
  if(path==="/ping")o={meta:meta,ok:true,app:"Aplikasi Contoh",daily_remaining:999};
  else if(path==="/events")o={meta:m({total:1,limit:5,offset:0}),data:[{
    id:"00000000-0000-0000-0000-000000000000",slug:"contoh-festival-musik",title:"Contoh Festival Musik",title_en:"Sample Music Festival",
    category:"festival",genre:"Pop",city:"Bandung",venue:"Lapangan Contoh",event_date:"2027-03-20",end_date:"2027-03-21",price_label:"Mulai Rp100.000",
    description:"Deskripsi contoh.",description_en:"Sample description.",lineup:"Band Contoh A, Band Contoh B",organizer:"Penyelenggara Contoh",
    ticket_url:"https://example.com/tiket",mountain:null,altitude_mdpl:null,difficulty:null,duration:null,
    url:"https://gowithdme.com/id/e/contoh-festival-musik",url_en:"https://gowithdme.com/en/e/contoh-festival-musik"}]};
  else if(path==="/mountains")o={meta:m({total:1,limit:5,offset:0}),data:[{slug:"gunung-contoh",name:"Gunung Contoh",province:"Jawa Barat",altitude_mdpl:2000}]};
  else if(path==="/cities")o={meta:m({total:2}),data:[{name:"Bandung",events:12},{name:"Surabaya",events:8}]};
  else if(path==="/categories")o={meta:m({total:2}),data:[{name:"konser",events:20},{name:"lari",events:7}]};
  else if(path==="/artists/top")o={meta:m({total:1,limit:5,offset:0}),data:[{rank:1,name:"Band Contoh A",events:4,cities:3,top_city:"Bandung",
    next_event:{slug:"contoh-festival-musik",date:"2027-03-20",url:"https://gowithdme.com/id/e/contoh-festival-musik"},
    artist_url:"https://artis.gowithdme.com/id/band-contoh-a"}]};
  else return"";
  return JSON.stringify(o,null,2);
}

/* Ringkasan jawaban /ping. header = nilai X-RateLimit-Remaining (sisa per menit, atau 0 saat ditolak). */
function pingView(status,body,header){
  var e=(body&&body.error)||{},ok=status===200&&!!body&&body.ok===true;
  var daily=ok&&body.daily_remaining!=null?body.daily_remaining:(e.reason==="daily_quota"?0:null);
  var minute=e.reason==="daily_quota"||header==null||header===""?null:Number(header);
  return{ok:ok,status:status,daily:daily,minute:minute,reason:e.reason||null,message:e.message||null};
}

var api={sample:sample,usageView:usageView,example:example,pingView:pingView,ENDPOINTS:ENDPOINTS,SCOPES:SCOPES,validate:validate,keyState:keyState,activeCount:activeCount,canIssue:canIssue,prefixLabel:prefixLabel,looksLikeKey:looksLikeKey};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.IB_DevCore=api;
})(typeof window!=="undefined"?window:globalThis);
