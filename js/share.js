/* Tombol bagikan untuk semua: kartu event, rincian, ajakan, pengajuan, dan halaman. IB_Share.open({title,text,url}) */
(function(){
var tr=window.IB_T||function(k){return k},dlg=null;
function toast(m){var t=document.getElementById("toast");if(!t)return;t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove("on")},2400)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function clean(u){try{var x=new URL(u,location.href);return /^https?:$/.test(x.protocol)?x.href:location.href}catch(e){return location.href}}
function copy(text,input){
  if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(text).then(function(){toast(tr("copied"))},function(){fallback()});
  fallback();
  function fallback(){try{input.select();input.setSelectionRange(0,9999);if(document.execCommand("copy"))return toast(tr("copied"))}catch(e){}toast(tr("copy_manual"))}}
var CH={WhatsApp:["#25D366","WA"],Telegram:["#229ED9","TG"],X:["#111111","X"],Facebook:["#1877F2","f"],Email:["#6E6E73",""]};
/* logo resmi (Simple Icons, CC0). bg = warna lingkaran, fill = warna logo, sz = ukuran logo (px) */
var BRAND={
WhatsApp:{bg:"#25D366",fill:"#fff",sz:26,d:"M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52s.198-.298.298-.497c.099-.198.05-.371-.025-.52s-.669-1.612-.916-2.207c-.242-.579-.487-.5-.669-.51a13 13 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074s2.096 3.2 5.077 4.487c.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413s.248-1.289.173-1.413c-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.82 9.82 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.82 11.82 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.9 11.9 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 0 0-3.48-8.413"},
Telegram:{bg:"#fff",fill:"#229ED9",sz:46,d:"M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm4.962 7.224c.1-.002.321.023.465.14a.5.5 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024q-.159.037-5.061 3.345-.72.495-1.302.48c-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789q.04-.324.893-.663 5.247-2.286 6.998-3.014c3.332-1.386 4.025-1.627 4.476-1.635"},
X:{bg:"#111",fill:"#fff",sz:21,d:"M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z"},
Facebook:{bg:"#fff",fill:"#1877F2",sz:46,d:"M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a9 9 0 0 1 1.141.195v3.325a9 9 0 0 0-.653-.036 27 27 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.7 1.7 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647"}};
function icon(n,c){var b=BRAND[n];if(!b)return esc(c[1]);return'<svg viewBox="0 0 24 24" width="'+b.sz+'" height="'+b.sz+'" fill="'+b.fill+'" aria-hidden="true"><path d="'+b.d+'"/></svg>'}
var MAIL='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
function build(){
  dlg=document.createElement("dialog");dlg.className="shr";dlg.setAttribute("aria-label",tr("share"));
  dlg.innerHTML='<div class="shb"><div class="shh"><b>'+esc(tr("share"))+'</b><button type="button" class="shx" data-sh-close aria-label="'+esc(tr("close"))+'">×</button></div>'
   +'<div class="shv"><span class="shi" id="shI" aria-hidden="true"></span><span class="sht"><b id="shT"></b><small id="shM"></small></span></div>'
   +'<div class="shg" id="shG" role="list"></div>'
   +'<div class="shc"><input id="shU" readonly aria-label="URL"><button type="button" class="btn sm" id="shCp">'+esc(tr("copy_link"))+'</button></div>'
   +'<button type="button" class="btn line sm block" id="shNat" hidden>'+esc(tr("share_more"))+'</button></div>';
  document.body.appendChild(dlg);
  dlg.addEventListener("click",function(ev){if(ev.target===dlg||ev.target.closest("[data-sh-close]"))dlg.close()});
}
function links(d){var u=encodeURIComponent(d.url),t=encodeURIComponent(d.text),tu=encodeURIComponent(d.text+" "+d.url);
  return[["WhatsApp","https://wa.me/?text="+tu],["Telegram","https://t.me/share/url?url="+u+"&text="+t],["X","https://twitter.com/intent/tweet?text="+t+"&url="+u],
    ["Facebook","https://www.facebook.com/sharer/sharer.php?u="+u],["Email","mailto:?subject="+encodeURIComponent(d.title)+"&body="+tu]]}
function sheet(d){
  if(!dlg)build();
  dlg.querySelector("#shT").textContent=d.title;
  dlg.querySelector("#shM").textContent=d.meta||"";
  var im=dlg.querySelector("#shI");im.style.backgroundImage=d.image?"url('"+String(d.image).replace(/'/g,"%27")+"')":"";im.classList.toggle("noimg",!d.image);
  dlg.querySelector("#shG").innerHTML=links(d).map(function(l){var c=CH[l[0]]||["#6E6E73",l[0].charAt(0)],mail=l[0]==="Email",ext=mail?"":' target="_blank" rel="noopener noreferrer"';
    return'<a role="listitem" class="shl" '+ext+' href="'+esc(l[1])+'"><span class="shk" style="background:'+(BRAND[l[0]]?BRAND[l[0]].bg:c[0])+'">'+(mail?MAIL:icon(l[0],c))+'</span><span>'+esc(l[0])+'</span></a>'}).join("");
  var inp=dlg.querySelector("#shU");inp.value=d.url;
  dlg.querySelector("#shCp").onclick=function(){copy(d.url,inp)};
  var nat=dlg.querySelector("#shNat");nat.hidden=!navigator.share;
  nat.onclick=function(){navigator.share({title:d.title,text:d.text,url:d.url}).then(function(){dlg.close()},function(){})};
  if(!dlg.open)dlg.showModal()}
function open(d){
  d={title:String(d.title||document.title).slice(0,140),text:String(d.text||d.title||document.title).slice(0,240),url:clean(d.url||location.href),image:d.image||"",meta:d.meta||""};
  var mobile=/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);
  if(mobile&&navigator.share)return navigator.share({title:d.title,text:d.text,url:d.url}).catch(function(e){if(!e||e.name!=="AbortError")sheet(d)});
  sheet(d)}
window.IB_Share={open:open};
/* tombol bagikan halaman di bilah atas */
var pg=document.getElementById("pgShare");
if(pg)pg.addEventListener("click",function(){var u=location.origin+location.pathname;open({title:document.title,text:tr("share_page",{t:document.title}),url:u})});
})();
