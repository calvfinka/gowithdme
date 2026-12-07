(function(){
var tr=window.IB_T||function(k){return k},C=window.IB_CONFIG||{},$=function(i){return document.getElementById(i)};
var mail=C.CONTACT_EMAIL||"",wa=String(C.CONTACT_WA||"").replace(/\D/g,"");
function toast(m){if(window.toast)return window.toast(m);var t=$("toast");if(!t)return;t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove("on")},1800)}
/* Kontak: nomor WhatsApp sengaja tidak ditampilkan; tombol tetap membuka percakapan. */
if($("hpMail"))$("hpMail").textContent=mail;
if($("hpMailBtn"))$("hpMailBtn").href="mailto:"+mail+"?subject="+encodeURIComponent(tr("hp_subject"))+"&body="+encodeURIComponent(tr("hp_body"));
if($("hpWaBtn"))$("hpWaBtn").href="https://wa.me/"+wa+"?text="+encodeURIComponent(tr("hp_wa_msg"));
document.addEventListener("click",function(e){var b=e.target.closest("[data-copy]");if(!b)return;
  var src=$("hpMail");
  function sel(){if(!window.getSelection||!src)return;var r=document.createRange();r.selectNodeContents(src);var s=getSelection();s.removeAllRanges();s.addRange(r)}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(mail).then(function(){toast(tr("hp_copied"))},sel);else sel()});

var box=$("faqBox");
if(box){
  var items=[].slice.call(box.querySelectorAll("details.fq")),groups=[].slice.call(box.querySelectorAll(".hpgrp")),
      chips=[].slice.call(document.querySelectorAll("#hpTopics .chip")),input=$("hq"),clear=$("hqx"),count=$("hpCount"),none=$("faqNone"),topic="";
  /* Pencarian tanpa memedulikan huruf besar/kecil dan tanda aksen; semua kata harus cocok. */
  function norm(s){return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"")}
  items.forEach(function(d){d._t=norm(d.textContent)});
  function setCount(n,q){if(!count)return;
    count.textContent=q?tr("hp_count_q",{n:n,q:q}):(n===1?tr("hp_count_one"):tr("hp_count",{n:n}))}
  function apply(){
    var raw=((input&&input.value)||"").trim(),words=norm(raw).split(/\s+/).filter(Boolean),n=0;
    groups.forEach(function(g){var vis=0,gm=!topic||g.dataset.g===topic;
      [].slice.call(g.querySelectorAll("details.fq")).forEach(function(d){
        var ok=gm&&words.every(function(w){return d._t.indexOf(w)>-1});
        d.hidden=!ok;
        if(ok){vis++;n++;if(words.length)d.open=n<=3}});
      g.hidden=!vis});
    if(none)none.hidden=n>0;
    if(clear)clear.hidden=!raw;
    setCount(n,raw)}
  if(input){input.addEventListener("input",function(){apply()});
    input.addEventListener("keydown",function(e){if(e.key==="Escape"&&input.value){input.value="";apply()}})}
  if(clear)clear.addEventListener("click",function(){input.value="";apply();input.focus()});
  chips.forEach(function(c){c.addEventListener("click",function(){topic=c.dataset.g||"";
    chips.forEach(function(x){var on=x===c;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on?"true":"false")});apply()})});
  /* Tautan dalam: #faq-N membuka jawabannya; ?q=kata mengisi pencarian. */
  function deep(){var m=/^#faq-(\d+)$/.exec(location.hash||""),d=m&&$("faq-"+m[1]);
    if(d){if(d.hidden){if(input)input.value="";topic="";chips.forEach(function(x){var on=!x.dataset.g;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on?"true":"false")});apply()}
      d.open=true;d.scrollIntoView({block:"center"})}}
  try{var q=new URLSearchParams(location.search).get("q");if(q&&input){input.value=q.slice(0,80)}}catch(e){}
  apply();deep();window.addEventListener("hashchange",deep);
  /* Tekan "/" untuk langsung mencari (kecuali sedang mengetik di kolom lain). */
  document.addEventListener("keydown",function(e){if(e.key!=="/"||e.ctrlKey||e.metaKey||e.altKey)return;
    var t=e.target;if(t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable))return;
    if(input){e.preventDefault();input.focus()}});
}
var y=$("year");if(y)y.textContent=new Date().getFullYear();
})();
