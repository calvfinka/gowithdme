(function(){
var $=function(i){return document.getElementById(i)};
var tr=window.IB_T||function(k){return k},ITEMS=tr("pack").split("|");
if($("pl")){
var KEY="ib_packing",saved={};
try{saved=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){}
$("pl").innerHTML=ITEMS.map(function(t,i){return'<li><label><input type="checkbox" data-i="'+i+'"'+(saved[i]?" checked":"")+'> '+t+'</label></li>'}).join("");
function prog(){var n=document.querySelectorAll("#pl input:checked").length;$("pbar").style.width=(n/ITEMS.length*100)+"%";$("pcount").textContent=tr("pcount",{n:n,m:ITEMS.length})}
$("pl").onchange=function(e){saved[e.target.dataset.i]=e.target.checked;try{localStorage.setItem(KEY,JSON.stringify(saved))}catch(x){}prog()};
$("pReset").onclick=function(){saved={};try{localStorage.removeItem(KEY)}catch(x){}[].forEach.call(document.querySelectorAll("#pl input"),function(i){i.checked=false});prog()};
prog();
}
function calc(){
  if(!$("hasil"))return;
  var t=Math.max(0,+$("total").value||0),n=Math.max(1,Math.floor(+$("orang").value||1)),a=Math.min(30,Math.max(0,+$("admin").value||0));
  var hf=$("hostFee")?Math.min(25,Math.max(0,+$("hostFee").value||0)):0;
  var res=window.IB_MonetizeCore?IB_MonetizeCore.calculateTripSplitWithFee(t,n,a,hf):{perPerson:Math.ceil(t*(100+a)/(100000*n))*1000,grandTotal:Math.round(t*(100+a+hf)/100)};
  var note=hf>0?tr("host_fee_note",{a:a,h:hf,g:res.grandTotal.toLocaleString(tr("numloc"))}):tr("round",{a:a});
  $("hasil").innerHTML=t?tr("per")+' <b>Rp'+res.perPerson.toLocaleString(tr("numloc"))+'</b><br><small>'+note+'</small>':tr("fill");
}
["total","orang","admin","hostFee"].forEach(function(i){if($(i))$(i).oninput=calc});calc();
})();

/* ---- alat bantu tambahan: estimasi waktu, logistik, suhu puncak, berat ransel ---- */
(function(){
var $=function(i){return document.getElementById(i)},tr=window.IB_T||function(k){return k};
function num(i){var e=$(i);return e&&e.value!==""?+e.value:NaN}
function nf(x,d){return (+x).toLocaleString(tr("numloc"),{maximumFractionDigits:d==null?1:d})}
function hm(h){var t=Math.round(h*60);return tr("tm_hm",{h:Math.floor(t/60),m:t%60})}
function clock(min){min=((Math.round(min)%1440)+1440)%1440;var h=Math.floor(min/60),m=min%60;return(h<10?"0":"")+h+(window.IB_LANG==="en"?":":".")+(m<10?"0":"")+m}
function on(ids,fn){if(!$(ids[0]))return;ids.forEach(function(i){var e=$(i);if(e){e.oninput=fn;e.onchange=fn}});fn()}

/* 1. Estimasi waktu: Naismith (5 km/jam + 1 jam per 600 m naik), turun 65% waktu naik, istirahat 10 mnt per jam jalan */
on(["tmDist","tmUp","tmPace","tmLoad","tmStart"],function(){
  var d=num("tmDist"),u=num("tmUp"),r=$("tmRes");
  if(!(d>0||u>0)){r.textContent=tr("tm_fill");return}
  d=Math.max(0,d||0);u=Math.max(0,u||0);
  var f=(+$("tmPace").value)*(+$("tmLoad").value);
  var up=(d/5+u/600)*f,dn=up*0.65,walk=up+dn,tot=walk*(1+10/60);
  var st=($("tmStart").value||"06:00").split(":"),s0=(+st[0])*60+(+st[1]||0);
  var arr=s0+up*60*(1+10/60),back=s0+tot*60;
  var h=tr("tm_res",{up:hm(up),dn:hm(dn),tot:hm(tot),arr:clock(arr),back:clock(back)});
  if(s0<17.5*60&&back>17.5*60)h+='<span class="w">'+tr("tm_late")+'</span>';
  r.innerHTML=h;
});

/* 2. Air, makanan, gas */
on(["spPeople","spDays","spHrs","spWater","spCold"],function(){
  var p=Math.max(1,Math.floor(num("spPeople")||1)),dy=Math.max(1,Math.floor(num("spDays")||1)),hr=Math.min(14,Math.max(1,num("spHrs")||1));
  var water=+$("spWater").value,cold=+$("spCold").value;
  var perDay=hr*0.5+1.5,wTot=Math.ceil(perDay*p*dy*2)/2;
  var kcal=Math.round((2000+200*hr)/50)*50,g=Math.round(kcal/4/10)*10;
  var gas=60*p*dy*(cold?1.5:1),cans=Math.max(1,Math.ceil(gas/230));
  $("spRes").innerHTML=tr("sp_res",{w:nf(perDay),wt:nf(wTot),k:nf(kcal,0),g:nf(g,0),c:cans,gg:nf(cans*230,0),wn:tr(water?"sp_wn_y":"sp_wn_n")});
});

/* 3. Suhu puncak: laju penurunan standar 6,5 C per 1.000 m; wind chill formula Kanada/AS (suhu <= 10 C, angin >= 4,8 km/jam) */
var M=window.IB_MOUNTAINS||[],dl=$("tpList");
if(dl)dl.innerHTML=M.map(function(m){return'<option value="'+m[0]+'">'+(m[2]?nf(m[2],0)+" mdpl":"")+'</option>'}).join("");
function pick(){var v=$("tpMtn").value.toLowerCase(),i;for(i=0;i<M.length;i++)if(M[i][0].toLowerCase()===v){if(M[i][2])$("tpTopH").value=M[i][2];break}}
on(["tpMtn","tpBaseH","tpTopH","tpBaseT","tpWind"],function(){
  if(this&&this.id==="tpMtn")pick();
  var b=num("tpBaseH"),t=num("tpTopH"),T=num("tpBaseT"),w=Math.max(0,num("tpWind")||0),r=$("tpRes");
  if(isNaN(b)||isNaN(t)||isNaN(T)){r.textContent=tr("tp_fill");return}
  var s=T-6.5*(t-b)/1000,feel="",lv=Math.pow(w,0.16);
  var eff=s;
  if(s<=10&&w>=4.8){eff=13.12+0.6215*s-11.37*lv+0.3965*s*lv;feel=tr("tp_feel",{f:nf(eff,0)})}
  var k=eff<=0?"tp_l0":eff<=5?"tp_l1":eff<=10?"tp_l2":"tp_l3";
  r.innerHTML=tr("tp_res",{t:nf(s,0),w:feel,lvl:tr(k)+(t>2500?tr("tp_ams"):"")});
});
$("tpMtn")&&($("tpMtn").addEventListener("change",function(){pick();$("tpTopH").dispatchEvent(new Event("input"))}));

/* 4. Berat ransel: tektok maks 15%; bermalam 20% (sampai 25% bagi yang terlatih) */
on(["ldBody","ldPack","ldKind"],function(){
  var bw=num("ldBody"),pk=num("ldPack"),r=$("ldRes");
  if(!(bw>0)||!(pk>=0)){r.textContent=tr("ld_fill");return}
  var day=$("ldKind").value==="d",ok=day?0.15:0.20,hi=day?0.15:0.25,p=pk/bw;
  var s=p<=ok?"ld_ok":p<=hi?"ld_hi":"ld_over";
  var cut=p>ok?Math.ceil((pk-ok*bw)*2)/2:0;
  r.innerHTML=tr("ld_res",{p:nf(p*100,0),s:tr(s),x:cut>0?tr("ld_cut",{k:nf(cut)}):""});
});
})();
