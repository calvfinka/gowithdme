/* GoWithDME: generator share halaman Paling Sering Manggung.
   Tautan yang dibagikan selalu URL kanonik halaman ini (tanpa query/hash), jadi penerima hanya membuka peringkat ini. */
(function(){
  var box=document.getElementById("psmShare"); if(!box) return;
  var d=document,st=box.querySelector(".psm-sh-st");
  var canon=(d.querySelector('link[rel="canonical"]')||{}).href||(location.origin+location.pathname);
  var url=canon.split("#")[0].split("?")[0];
  var text=(box.getAttribute("data-text")||"").replace("{top}",box.getAttribute("data-top")||"");
  var full=text+" "+url;
  function say(m){if(st){st.textContent=m;clearTimeout(say.t);say.t=setTimeout(function(){st.textContent=""},3000)}}
  function q(s){return encodeURIComponent(s)}
  var links={wa:"https://wa.me/?text="+q(full),tg:"https://t.me/share/url?url="+q(url)+"&text="+q(text),
    x:"https://twitter.com/intent/tweet?text="+q(text)+"&url="+q(url),fb:"https://www.facebook.com/sharer/sharer.php?u="+q(url)};
  Object.keys(links).forEach(function(k){var a=box.querySelector('[data-sh="'+k+'"]');if(a)a.href=links[k]});
  var nb=box.querySelector('[data-sh="native"]');
  if(nb&&navigator.share){nb.hidden=false;nb.addEventListener("click",function(){navigator.share({title:d.title,text:text,url:url}).catch(function(){})})}
  function copy(){
    var ok=function(){say(box.getAttribute("data-copied"))};
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(ok,fallback)}else fallback();
    function fallback(){var t=d.createElement("textarea");t.value=url;t.style.cssText="position:fixed;opacity:0";d.body.appendChild(t);t.select();try{d.execCommand("copy");ok()}catch(e){}d.body.removeChild(t)}
  }
  function items(){
    return [].slice.call(d.querySelectorAll("#psmList li")).slice(0,5).map(function(li){
      return{name:(li.querySelector("a")||{}).textContent||"",n:li.getAttribute("data-n")||""};
    });
  }
  function wrap(c,t,max){var w=t.split(" "),l="",o=[];w.forEach(function(x){var n=l?l+" "+x:x;if(c.measureText(n).width>max&&l){o.push(l);l=x}else l=n});if(l)o.push(l);return o}
  function card(){
    var W=1080,H=1350,c=d.createElement("canvas");c.width=W;c.height=H;var g=c.getContext("2d");
    var gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,"#0b4a3a");gr.addColorStop(1,"#0e5a46");g.fillStyle=gr;g.fillRect(0,0,W,H);
    var F='"Plus Jakarta Sans",system-ui,sans-serif';
    g.fillStyle="#fbbf24";g.font="800 40px "+F;g.fillText("GoWithDME",72,110);
    g.fillStyle="#fff";g.font="800 76px "+F;g.fillText(box.getAttribute("data-card-t")||"",72,230);
    var y=340,i=0,list=items(),unit=box.getAttribute("data-card-u")||"";
    list.forEach(function(a){
      g.fillStyle=i===0?"#fbbf24":"rgba(255,255,255,.12)";
      g.beginPath();(g.roundRect||g.rect).call(g,72,y,W-144,150,i===0?28:24);g.fill();
      g.fillStyle=i===0?"#0b3a2d":"#fff";g.font="800 56px "+F;g.fillText(String(i+1),104,y+95);
      g.font="700 48px "+F;var nm=wrap(g,a.name,640)[0]||a.name;g.fillText(nm,190,y+78);
      g.font="500 32px "+F;g.globalAlpha=.85;g.fillText(a.n+" "+unit,190,y+122);g.globalAlpha=1;
      y+=172;i++;
    });
    g.fillStyle="#fff";g.font="600 38px "+F;g.fillText(url.replace(/^https?:\/\//,""),72,H-72);
    return c;
  }
  function saveImg(){
    var c=card();
    c.toBlob(function(b){
      if(!b)return;
      var f;try{f=new File([b],"paling-sering-manggung.png",{type:"image/png"})}catch(e){}
      if(f&&navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],text:text,url:url}).catch(function(){});return}
      var a=d.createElement("a");a.href=URL.createObjectURL(b);a.download="paling-sering-manggung.png";d.body.appendChild(a);a.click();
      setTimeout(function(){URL.revokeObjectURL(a.href);d.body.removeChild(a)},1000);say(box.getAttribute("data-imgok"));
    },"image/png");
  }
  box.addEventListener("click",function(e){
    var b=e.target.closest("[data-sh]");if(!b)return;var k=b.getAttribute("data-sh");
    if(k==="copy")copy();else if(k==="img")saveImg();
  });
})();
