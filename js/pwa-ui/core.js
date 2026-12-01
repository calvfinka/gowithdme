/* Logika murni Home aplikasi (tanpa DOM) supaya bisa diuji: filter kategori, waktu, lokasi, gratis, sisa slot. */
(function(root){
var CATS={
  konser:{tags:["konser","festival","kpop","jamsession"],niche:["musik"],ev:["konser","festival"]},
  nonton:{tags:["film","anime","teater","komedi"],niche:[],ev:["komedi","pameran"]},
  nongkrong:{tags:["nongkrong","ngopi"],niche:[],ev:["meetup"]},
  olahraga:{tags:["lari","futsal","badminton","gym","renang","sepeda","naikgunung"],niche:["olahraga","petualangan"],ev:["naikgunung"]},
  kuliner:{tags:["kulineran","masak","ngopi"],niche:["kuliner"],ev:[]}};
function plus(day,n){var t=new Date(day+"T00:00:00Z");t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)}
function inCat(it,cat){var c=CATS[cat];if(!c)return true;
  if((it.tags||[]).some(function(t){return c.tags.indexOf(t)>-1}))return true;
  if(c.niche.indexOf(it.niche)>-1)return true;
  /* ajakan berlabel sendiri tidak ditebak ulang dari kategori event */
  return !(it.tags||[]).length&&c.ev.indexOf(it.category)>-1}
function inWhen(it,when,today){if(!when)return true;if(!it.start)return false;
  var to=when==="today"?today:plus(today,6);
  return it.start<=to&&(it.end||it.start)>=today}
function isFree(it){return /gratis|free|^\s*(rp\.?\s*)?0\s*$/i.test(String(it.price||""))}
function isNear(it,city,provOf){if(!city)return true;if(it.city===city)return true;
  var p=provOf(city);return !!p&&provOf(it.city)===p}
function filter(list,f,today,provOf){
  var q=String(f.q||"").trim().toLowerCase();
  var out=list.filter(function(it){
    return inCat(it,f.cat)&&inWhen(it,f.when,today)&&(!f.free||isFree(it))&&(!f.near||isNear(it,f.city,provOf))&&
      (!q||[it.title,it.city,it.eventTitle,it.host,it.venue,it.lineup,(it.tags||[]).join(" ")].join(" ").toLowerCase().indexOf(q)>-1)});
  return out.sort(function(a,b){
    var na=f.city&&a.city===f.city?0:1,nb=f.city&&b.city===f.city?0:1;
    var sa=a.start&&a.start<today?today:a.start,sb=b.start&&b.start<today?today:b.start;
    return na-nb||String(sa||"9999").localeCompare(String(sb||"9999"))})}
/* Harga singkat untuk lencana: "Mulai Dari Rp50.000-Rp100.000" -> "Dari Rp50rb", "Rp180.000" -> "Rp180rb", "Gratis" -> "Gratis". */
function shortPrice(raw,en){var s=String(raw==null?"":raw).trim();if(!s)return"";
  var nums=[],re=/Rp\.?\s*([\d.,]+)/gi,m;
  while((m=re.exec(s))){var n=parseInt(m[1].replace(/[.,]/g,""),10);if(isFinite(n))nums.push(n)}
  if(!nums.length)return/gratis|free/i.test(s)?(en?"Free":"Gratis"):s.length>18?s.slice(0,17)+"\u2026":s;
  var lo=Math.min.apply(null,nums),hi=Math.max.apply(null,nums);
  if(!hi)return en?"Free":"Gratis";
  function f(n){if(n>=1e6){var j=Math.round(n/1e5)/10;return"Rp"+String(j).replace(".",en?".":",")+(en?"M":"jt")}
    if(n>=1000)return"Rp"+Math.round(n/1000)+(en?"K":"rb");return"Rp"+n}
  return lo===hi?f(lo):(en?"From ":"Dari ")+f(lo)}
function slotsLeft(i){return i.status==="full"?0:Math.max(0,(+i.capacity||0)-(+i.filled||0))}
function firstName(list){for(var i=0;i<list.length;i++){var n=String(list[i]||"").trim().split(/\s+/)[0];if(n)return n.slice(0,24)}return""}
root.IB_PwaCore={firstName:firstName,filter:filter,inCat:inCat,inWhen:inWhen,isFree:isFree,isNear:isNear,slotsLeft:slotsLeft,shortPrice:shortPrice,plus:plus};
})(typeof window!=="undefined"?window:globalThis);
