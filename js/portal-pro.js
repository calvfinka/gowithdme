/* GoWithDME Super-Portal Pro: 38-Province Location Explorer (+Radius & Basecamps),
   Multi-Stream Portal Tabs (Events, Hiking, Blog, Deals & Partners),
   Monetization Calculator & Ad Booking Hub, Regional Pulse & Native Spotlight. */
(function(){
  var d=document,$=function(id){return d.getElementById(id)};
  var tr=window.IB_T||function(k){return k};
  var L=window.IB_LANG==="en"?"en":"id";
  var REG=window.IB_REGIONS||{},MAC=window.IB_MACRO||{},GEO=window.IB_GEO||{},AREAS=window.IB_AREAS||{};
  var C=window.IB_CONFIG||{},PC=window.IB_PortalCore,MC=window.IB_MonetizeCore;
  var INIT_HASH=(location.hash||"").replace(/^#/,"");

  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  /* teks cadangan bila kamus (js/i18n.js) belum dibangun ulang: tr() mengembalikan kuncinya */
  function trf(k,id,en,p){var t=tr(k,p);if(t&&t!==k)return t;var x=L==="en"?en:id;return p&&p.n!=null?x.replace("{n}",p.n):x}
  function cnt(n,idw,enOne,enMany){return n+" "+(L==="en"?(n===1?enOne:enMany):idw)}
  function pv(p){return window.IB_PROV?window.IB_PROV(p):p}
  function activeEvents(){return window.IB_Api?IB_Api.events().filter(IB_Api.isActive):[]}

  /* ---- Active location label across topbar & portal ---- */
  function curLoc(){
    if(window.IB_Api&&IB_Api.filters){
      var f=IB_Api.filters();
      return{city:f.city||"semua",prov:f.prov||"",macro:f.macro||"",radiusKm:+f.radiusKm||0};
    }
    try{var s=JSON.parse(localStorage.getItem("gwm_loc")||"null");if(s)return s}catch(e){}
    return{city:"semua",prov:"",macro:"",radiusKm:0};
  }
  function formatLocLabel(loc){
    if(loc.city&&loc.city!=="semua"){
      if(loc.radiusKm>0)return loc.city+" (+"+loc.radiusKm+" km)";
      return loc.city;
    }
    if(loc.prov)return pv(loc.prov);
    if(loc.macro)return loc.macro;
    return tr("loc_all_id");
  }
  function updateLocBadges(){
    var loc=curLoc(),lbl=formatLocLabel(loc);
    var tb=$("tbLocLbl");if(tb)tb.textContent=lbl;
    var hasLoc=(loc.city&&loc.city!=="semua")||!!loc.prov||!!loc.macro;
    var sbTxt=$("locScopeTxt"),sbClr=$("locScopeClear");
    if(sbTxt&&window.IB_Api){
      var n=IB_Api.filteredCount?IB_Api.filteredCount():IB_Api.count("semua");
      sbTxt.textContent=hasLoc?tr("loc_scope_detail",{label:lbl,n:n}):tr("loc_scope_all",{n:n});
      if(sbClr)sbClr.hidden=!hasLoc;
    }
    if($("locQuickBar")&&$("locQuickBar").onclick)renderQuickBar();
  }

  /* ---- Hero Macro-Region Quick Switcher ---- */
  /* Bilah wilayah satu baris yang menyesuaikan: urutan prioritas = wilayah terpilih, wilayah kotamu, lalu yang paling banyak event.
     Chip yang tidak muat di lebar layar ikut terlipat ke "Lainnya +N" (dikelompokkan Jawa & Bali / Luar Jawa). */
  var qbOpen=false;
  function macroGroup(m){return /^(Jabodetabek|Jawa|Bali)/i.test(m)?"java":"out"}
  function myMacro(l){
    var city=(l.city&&l.city!=="semua")?l.city:(C.DEFAULT_CITY||"");
    if(!PC||!city)return "";
    var prov=l.prov||PC.resolveProvince(city,REG);
    return prov?(PC.resolveMacroRegion(prov,MAC)||""):"";
  }
  function macroOrder(l){
    var macros=Object.keys(MAC),ev=activeEvents(),cnt={};
    macros.forEach(function(m){
      cnt[m]=PC&&ev.length?ev.filter(function(e){return PC.filterEventsByLocation([e],{city:"semua",prov:"",macro:m,radiusKm:0},REG,GEO,MAC).length>0}).length:0;
    });
    var first=[l.macro,myMacro(l)].filter(function(m,i,a){return m&&macros.indexOf(m)>=0&&a.indexOf(m)===i});
    var rest=macros.filter(function(m){return first.indexOf(m)<0}).sort(function(a,b){return cnt[b]-cnt[a]||macros.indexOf(a)-macros.indexOf(b)});
    return first.concat(rest);
  }
  /* sembunyikan chip berprioritas terendah sampai satu baris muat; kembalikan yang disembunyikan */
  function fitRow(row,sel){
    var items=[].slice.call(row.querySelectorAll(sel)),hid=[];
    items.forEach(function(b){b.hidden=false});
    if(!row.clientWidth)return hid;  /* belum tampil (lebar 0): jangan sembunyikan apa pun */
    for(var k=items.length-1;k>=0&&row.scrollWidth>row.clientWidth+1;k--){items[k].hidden=true;hid.unshift(items[k])}
    return hid;
  }
  function renderQuickBar(){
    var qb=$("locQuickBar");if(!qb)return;
    var l=curLoc(),cur=l.macro||"",hasLoc=(l.city&&l.city!=="semua")||!!l.prov||!!l.macro,order=macroOrder(l);
    var btn=function(m,x){return'<button type="button" '+(x||"")+' data-qmacro="'+esc(m)+'" aria-pressed="'+(cur===m?"true":"false")+'">'+esc(m)+'</button>'};
    var row='<button type="button" class="lqb-all" data-qmacro="" aria-pressed="'+(!hasLoc?"true":"false")+'">'+esc(tr("loc_all_id"))+'</button>'+
      order.map(function(m){return btn(m,'data-fit="1"')}).join("")+
      '<button type="button" class="lqb-tog" id="qbarMore" aria-expanded="'+(qbOpen?"true":"false")+'"></button>'+
      '<button type="button" class="lqb-exp" id="qbarExplorer" title="38 '+esc(tr("loc_prov_h"))+' · 120+" aria-label="38 '+esc(tr("loc_prov_h"))+' · 120+"><svg class="i" aria-hidden="true"><use href="#i-compass"/></svg></button>';
    qb.innerHTML='<div class="lqb-row">'+row+'</div><div class="lqb-more" id="qbarPanel" hidden></div>';
    var rowEl=qb.firstChild,tog=$("qbarMore");
    tog.textContent="+"+order.length;  /* ukur dengan label terpanjang; label pendek supaya wilayahmu tetap muat */
    var hid=fitRow(rowEl,"[data-fit]");
    if(!hid.length){tog.hidden=true;return}
    var full=qbOpen?trf("loc_less","Ringkas","Show less"):trf("loc_more","Wilayah lain +{n}","More regions +{n}",{n:hid.length});
    tog.textContent=qbOpen?"\u2212":"+"+hid.length;tog.title=full;tog.setAttribute("aria-label",full);
    if(qbOpen){
      var panel=$("qbarPanel"),names=hid.map(function(b){return b.dataset.qmacro}),h="";
      [["java","loc_grp_java","Jawa & Bali","Java & Bali"],["out","loc_grp_out","Luar Jawa","Outside Java"]].forEach(function(g){
        var ms=names.filter(function(m){return macroGroup(m)===g[0]});
        if(ms.length)h+='<div class="lqb-grp"><span class="lqb-gl">'+esc(trf(g[1],g[2],g[3]))+'</span>'+ms.map(function(m){return btn(m)}).join("")+'</div>';
      });
      panel.innerHTML=h;panel.hidden=false;
    }
  }
  var qbT;window.addEventListener("resize",function(){clearTimeout(qbT);qbT=setTimeout(function(){if($("locQuickBar")&&$("locQuickBar").onclick)renderQuickBar()},150)});
  function buildQuickMacroBar(){
    var qb=$("locQuickBar");if(!qb)return;
    renderQuickBar();
    qb.onclick=function(e){
      var ex=e.target.closest("#qbarExplorer");if(ex){openLocModal();return}
      var tg=e.target.closest("#qbarMore");if(tg){qbOpen=!qbOpen;renderQuickBar();return}
      var b=e.target.closest("[data-qmacro]");if(!b)return;
      var m=b.dataset.qmacro;
      if(window.IB_Api&&IB_Api.setLocation){
        IB_Api.setLocation(m?{city:"semua",prov:"",macro:m,radiusKm:0}:{city:"semua",prov:"",macro:"",radiusKm:0});
      }else{
        location.href=m?("event?macro="+encodeURIComponent(m)):"event";
      }
    };
  }

  /* ---- 38-Province Location Explorer Dialog ---- */
  var draft={city:"semua",prov:"",macro:"",radiusKm:0,mode:"city"};
  function openLocModal(){
    var dlg=$("locDlg");if(!dlg)return;
    var cur=curLoc();
    draft={city:cur.city||"semua",prov:cur.prov||"",macro:cur.macro||"",radiusKm:+cur.radiusKm||0,mode:"city"};
    if(!draft.macro&&draft.prov&&PC)draft.macro=PC.resolveMacroRegion(draft.prov,MAC);
    if(!draft.macro&&draft.city!=="semua"&&PC){
      var rp=PC.resolveProvince(draft.city,REG);
      if(rp){draft.prov=rp;draft.macro=PC.resolveMacroRegion(rp,MAC)}
    }
    if(cur.prov&&cur.city==="semua")draft.mode="prov";
    else if(cur.macro&&!cur.prov&&cur.city==="semua")draft.mode="macro";
    if($("locSearch"))$("locSearch").value="";
    renderLocModal();
    if(dlg.showModal)dlg.showModal();
  }
  function countByCity(){
    var cnt={};activeEvents().forEach(function(e){if(e.city)cnt[e.city]=(cnt[e.city]||0)+1});
    return cnt;
  }
  function renderLocModal(){
    var dlg=$("locDlg");if(!dlg)return;
    var q=($("locSearch")?$("locSearch").value:"").trim().toLowerCase();
    var cnt=countByCity(),macros=Object.keys(MAC),provs=Object.keys(REG);

    /* Macros column */
    var mHtml='<button type="button" data-lm="" class="'+(draft.macro===""?"on":"")+'"><span>'+esc(tr("loc_all_id"))+'</span></button>';
    macros.forEach(function(m){
      mHtml+='<button type="button" data-lm="'+esc(m)+'" class="'+(draft.macro===m?"on":"")+'"><span>'+esc(m)+'</span></button>';
    });
    $("locMacros").innerHTML=mHtml;

    /* Provinces column */
    var visProvs=q?provs.filter(function(p){
      return p.toLowerCase().indexOf(q)>-1||pv(p).toLowerCase().indexOf(q)>-1||(REG[p]||[]).some(function(c){
        return c.toLowerCase().indexOf(q)>-1||(AREAS[c]||[]).some(function(a){return a.toLowerCase().indexOf(q)>-1});
      });
    }):(draft.macro?(MAC[draft.macro]||[]):provs);
    if(!draft.prov&&visProvs.length)draft.prov=visProvs[0];
    if(draft.prov&&visProvs.indexOf(draft.prov)<0&&visProvs.length)draft.prov=visProvs[0];

    $("locProvs").innerHTML=visProvs.length?visProvs.map(function(p){
      var pTotal=(REG[p]||[]).reduce(function(s,c){return s+(cnt[c]||0)},0);
      return'<button type="button" data-lp="'+esc(p)+'" class="'+(draft.prov===p?"on":"")+'"><span>'+esc(pv(p))+'</span>'+(pTotal?'<small>'+pTotal+'</small>':'')+'</button>';
    }).join(""):'<p class="meta">—</p>';

    /* Cities column */
    var visCities=[];
    if(q){
      provs.forEach(function(p){
        var pMatch=p.toLowerCase().indexOf(q)>-1||pv(p).toLowerCase().indexOf(q)>-1;
        (REG[p]||[]).forEach(function(c){
          var aMatch=(AREAS[c]||[]).some(function(a){return a.toLowerCase().indexOf(q)>-1});
          if(pMatch||c.toLowerCase().indexOf(q)>-1||aMatch)visCities.push({c:c,p:p});
        });
      });
    }else if(draft.prov&&REG[draft.prov]){
      visCities=REG[draft.prov].map(function(c){return{c:c,p:draft.prov}});
    }
    $("locCityH").textContent=q?(tr("loc_city_h")+" ("+visCities.length+")"):(draft.prov?pv(draft.prov):tr("loc_city_h"));
    $("locCities").innerHTML=visCities.length?visCities.map(function(it){
      var on=draft.city===it.c&&draft.mode==="city";
      return'<button type="button" data-lc="'+esc(it.c)+'" data-lcp="'+esc(it.p)+'" class="'+(on?"on":"")+'"><span>'+esc(it.c)+'</span>'+(cnt[it.c]?'<small>'+cnt[it.c]+'</small>':'')+'</button>';
    }).join(""):'<p class="meta">—</p>';

    /* Radius buttons */
    var radVal=draft.mode==="prov"?"prov":draft.mode==="macro"?"macro":String(draft.radiusKm||0);
    [].forEach.call($("locRad").querySelectorAll("button"),function(b){
      b.setAttribute("aria-pressed",b.dataset.rad===radVal?"true":"false");
    });

    /* Extra info: Sub-areas/Basecamps + Nearby cities in radius */
    var extra=$("locExtra"),parts=[];
    if(draft.city&&draft.city!=="semua"){
      if(AREAS[draft.city]){
        parts.push('<div class="locd-exb"><b>'+esc(tr("loc_areas_h"))+' · '+esc(draft.city)+'</b><p>'+esc(AREAS[draft.city].join(" · "))+'</p></div>');
      }
      var rad=+draft.radiusKm||50;
      if(PC&&GEO[draft.city]){
        var near=PC.getNearbyCities(draft.city,GEO,rad).slice(0,8);
        if(near.length){
          parts.push('<div class="locd-exb"><b>'+esc(tr("loc_near_h"))+' ('+rad+' km)</b><div class="locd-near">'+near.map(function(x){
            return'<button type="button" data-lc="'+esc(x.city)+'">'+esc(x.city)+' <small>'+x.distanceKm+' km</small></button>';
          }).join("")+'</div></div>');
        }
      }
    }
    extra.hidden=!parts.length;extra.innerHTML=parts.join("");

    /* Summary text */
    var summary=tr("loc_all_id");
    if(draft.mode==="macro"&&draft.macro)summary=draft.macro;
    else if(draft.mode==="prov"&&draft.prov)summary=pv(draft.prov);
    else if(draft.city&&draft.city!=="semua")summary=draft.city+(draft.radiusKm>0?" (+"+draft.radiusKm+" km)":"");
    $("locSelTxt").textContent=summary;
  }

  function applyDraftLocation(){
    var loc={city:"semua",prov:"",macro:"",radiusKm:0};
    if(draft.mode==="macro"&&draft.macro)loc.macro=draft.macro;
    else if(draft.mode==="prov"&&draft.prov)loc.prov=draft.prov;
    else if(draft.city&&draft.city!=="semua"){loc.city=draft.city;loc.radiusKm=+draft.radiusKm||0;}
    try{
      if(loc.city==="semua"&&!loc.prov&&!loc.macro)localStorage.removeItem("gwm_loc");
      else localStorage.setItem("gwm_loc",JSON.stringify(loc));
    }catch(e){}
    var dlg=$("locDlg");if(dlg&&dlg.close)dlg.close();
    if(window.IB_Api&&IB_Api.setLocation){
      IB_Api.setLocation(loc);
    }else{
      var p=new URLSearchParams();
      if(loc.city!=="semua"){p.set("kota",loc.city);if(loc.radiusKm)p.set("rad",String(loc.radiusKm))}
      else if(loc.prov)p.set("prov",loc.prov);
      else if(loc.macro)p.set("macro",loc.macro);
      location.href="event"+(p.toString()?"?"+p.toString():"");
    }
  }

  function bindLocationExplorer(){
    ["tbLocBtn","railLocOpen","locScopeChange"].forEach(function(id){
      var el=$(id);if(el)el.addEventListener("click",openLocModal);
    });
    if($("locScopeClear"))$("locScopeClear").addEventListener("click",function(){
      if(window.IB_Api&&IB_Api.setLocation)IB_Api.setLocation({city:"semua",prov:"",macro:"",radiusKm:0});
    });
    var dlg=$("locDlg");if(!dlg)return;
    $("locDlgX").onclick=function(){dlg.close()};
    dlg.onclick=function(e){if(e.target===dlg)dlg.close()};
    $("locSearch").oninput=renderLocModal;
    $("locMacros").onclick=function(e){
      var b=e.target.closest("[data-lm]");if(!b)return;
      draft.macro=b.dataset.lm;draft.prov="";draft.city="semua";draft.mode=draft.macro?"macro":"city";
      renderLocModal();
    };
    $("locProvs").onclick=function(e){
      var b=e.target.closest("[data-lp]");if(!b)return;
      draft.prov=b.dataset.lp;if(PC)draft.macro=PC.resolveMacroRegion(draft.prov,MAC);
      draft.city=(REG[draft.prov]||[])[0]||"semua";draft.mode="prov";
      renderLocModal();
    };
    $("locCities").onclick=function(e){
      var b=e.target.closest("[data-lc]");if(!b)return;
      draft.city=b.dataset.lc;draft.prov=b.dataset.lcp||draft.prov;
      if(PC&&draft.prov)draft.macro=PC.resolveMacroRegion(draft.prov,MAC);
      draft.mode="city";renderLocModal();
    };
    $("locExtra").onclick=function(e){
      var b=e.target.closest("[data-lc]");if(!b)return;
      draft.city=b.dataset.lc;draft.mode="city";
      if(PC){var rp=PC.resolveProvince(draft.city,REG);if(rp){draft.prov=rp;draft.macro=PC.resolveMacroRegion(rp,MAC)}}
      renderLocModal();
    };
    $("locRad").onclick=function(e){
      var b=e.target.closest("[data-rad]");if(!b)return;
      var r=b.dataset.rad;
      if(r==="prov"){draft.mode="prov";draft.radiusKm=0}
      else if(r==="macro"){draft.mode="macro";draft.radiusKm=0}
      else{draft.mode="city";draft.radiusKm=parseInt(r,10)||0;if(draft.city==="semua"&&draft.prov&&REG[draft.prov])draft.city=REG[draft.prov][0]}
      renderLocModal();
    };
    $("locReset").onclick=function(){
      draft={city:"semua",prov:"",macro:"",radiusKm:0,mode:"city"};applyDraftLocation();
    };
    $("locApply").onclick=applyDraftLocation;
  }

  /* ---- Multi-Portal Workspace Tabs (Events / Hike / Blog / Deals / Promo) ---- */
  var curTab="events",blogPosts=null,blogCat="semua";
  function switchTab(tab,scroll){
    if(["events","hike","blog","deals","promo"].indexOf(tab)<0)tab="events";
    curTab=tab;
    var pts=$("portalTabs");
    if(pts)[].forEach.call(pts.querySelectorAll("[data-ptab]"),function(b){
      b.setAttribute("aria-selected",b.dataset.ptab===tab?"true":"false");
    });
    if($("paneEvents"))$("paneEvents").hidden=!(tab==="events"||tab==="hike");
    if($("paneBlog"))$("paneBlog").hidden=tab!=="blog";
    if($("paneDeals"))$("paneDeals").hidden=tab!=="deals";
    if($("panePromo"))$("panePromo").hidden=tab!=="promo";

    if((tab==="events"||tab==="hike")&&window.IB_Api&&IB_Api.set){
      IB_Api.set({cat:tab==="hike"?"naikgunung":"semua"});
    }
    if(tab==="blog")loadBlog();
    if(tab==="deals")renderDeals();
    if(tab==="promo")initPromo();

    if(history.replaceState&&d.body.classList.contains("nv-home")){
      var h=tab==="events"?"":("#"+tab);
      history.replaceState(null,"",location.pathname+location.search+h);
    }
    if(scroll&&pts)pts.scrollIntoView({behavior:"smooth",block:"start"});
  }

  /* ---- Berita & Panduan Blog Tab ---- */
  var BLOG_CAT_LABELS={berita:"Berita","panduan-konser":"Panduan Konser","tips-gunung":"Tips Gunung",wisata:"Wisata",opini:"Opini",review:"Review",komunitas:"Komunitas",hiburan:"Hiburan"};
  /* nama niche mengikuti bahasa halaman (kamus blog_c_*); kategori lain memakai nama bawaan */
  function blogCatLabel(c){var k="blog_c_"+String(c).replace(/-/g,"_"),t=tr(k);if(t&&t!==k)return t;var EN={"panduan-konser":"Concert Guides","tips-gunung":"Hiking Tips",komunitas:"Community"};return L==="en"&&EN[c]?EN[c]:(BLOG_CAT_LABELS[c]||c||"Blog")}
  var BLOG_SHOW=6,blogAll=false;
  function stripHtml(s){return String(s||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim()}
  /* Sumber tab: tulisan yang admin terbitkan di Supabase (langsung, jadi hasil panel admin ikut berubah di beranda).
     Cadangan: data/posts.json (hasil build) bila Supabase gagal/dijeda. Hanya topik terkait (IB_BlogTab.TOPICS).
     Hemat egress: simpan 2 menit di sessionStorage; admin-blog.js ikut menghapusnya bila admin menyimpan dari tab yang sama; tab lain menyusul <=2 menit. */
  var BLOG_KEY="gwm_blogtab_v1",BLOG_TTL=120000,BLOG_PER_TOPIC=8;
  function blogCacheGet(){try{var o=JSON.parse(sessionStorage.getItem(BLOG_KEY)||"null");if(o&&Array.isArray(o.rows)&&Date.now()-o.t<BLOG_TTL)return o.rows}catch(e){}return null}
  function blogCachePut(rows){try{sessionStorage.setItem(BLOG_KEY,JSON.stringify({t:Date.now(),rows:rows}))}catch(e){}}
  function blogLive(){
    var BT=window.IB_BlogTab,U=(C.SUPABASE_URL||"").replace(/\/+$/,""),K=C.SUPABASE_ANON_KEY||"";
    if(!BT||!U||!K)return Promise.resolve(null);
    var cols="id,title,slug,category,body,is_html,published_at";
    var url=U+"/rest/v1/blog_posts?status=eq.published&"+BT.query()+"&select="+cols+"&order=published_at.desc&limit="+(BT.TOPICS.length*BLOG_PER_TOPIC);
    return fetch(url,{headers:{apikey:K,Authorization:"Bearer "+K}}).then(function(r){return r.ok?r.json():null}).then(function(rows){
      return Array.isArray(rows)?BT.limit(rows,BLOG_PER_TOPIC):null;
    }).catch(function(){return null});
  }
  function loadBlog(){
    var grid=$("blogGrid");if(!grid)return;
    if(blogPosts){renderBlog();return}
    var cached=blogCacheGet();
    if(cached){blogPosts=cached;renderBlog();return}
    grid.innerHTML='<div class="sk"></div><div class="sk"></div>';
    blogLive().then(function(rows){
      if(rows){blogPosts=rows;blogCachePut(rows);renderBlog();return}
      return fetch("../data/posts.json").then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(arr){
        blogPosts=Array.isArray(arr)?arr:[];renderBlog();
      }).catch(function(){blogPosts=[];renderBlog()});
    });
  }
  function renderBlog(){
    var grid=$("blogGrid"),catsEl=$("blogCats");if(!grid||!blogPosts)return;
    var BT=window.IB_BlogTab,all=BT?BT.keep(blogPosts):blogPosts;
    var cats=["semua"].concat(BT?BT.topics(all):[]);
    if(cats.indexOf(blogCat)<0)blogCat="semua";
    if(catsEl){
      catsEl.innerHTML=cats.map(function(c){
        var lbl=c==="semua"?tr("blog_cat_all"):blogCatLabel(c);
        return'<button type="button" data-bc="'+esc(c)+'" aria-pressed="'+(blogCat===c)+'">'+esc(lbl)+'</button>';
      }).join("");
      catsEl.onclick=function(e){var b=e.target.closest("[data-bc]");if(!b)return;blogCat=b.dataset.bc;blogAll=false;renderBlog()};
    }
    var list=all.filter(function(p){return blogCat==="semua"||p.category===blogCat});
    if(!list.length){grid.innerHTML='<div class="empty"><b>'+esc(tr("blog_empty"))+'</b></div>';return}
    var more=blogAll?0:Math.max(0,list.length-BLOG_SHOW);
    if(more)list=list.slice(0,BLOG_SHOW);
    grid.innerHTML=list.map(function(p,idx){
      var txt=stripHtml(p.body),excerpt=txt.slice(0,140).replace(/\s+\S*$/,"")+"…";
      var mins=Math.max(2,Math.round(txt.split(/\s+/).length/180));
      var dt=String(p.published_at||"").slice(0,10);
      var catLbl=blogCatLabel(p.category);
      return'<article class="blog-card" data-bidx="'+blogPosts.indexOf(p)+'">'+
        '<div class="bc-meta"><span>'+esc(catLbl)+'</span><span> · '+esc(dt)+'</span><span> · '+esc(tr("blog_min",{n:mins}))+'</span></div>'+
        '<h3>'+esc(p.title)+'</h3><p>'+esc(excerpt)+'</p>'+
        '<div class="bc-foot"><button type="button" class="lnk" data-bopen="'+blogPosts.indexOf(p)+'">'+esc(tr("blog_read"))+' →</button><a class="lnk" href="https://blog.gowithdme.com/'+esc(p.category||"berita")+'/'+esc(p.slug)+'">URL</a></div>'+
      '</article>';
    }).join("")+(more?'<div class="nv-more" style="grid-column:1/-1"><button type="button" class="btn line" data-bmore="1">'+esc(trf("blog_more","Lihat {n} lagi","Show {n} more",{n:more}))+'</button></div>':"");
    grid.onclick=function(e){
      if(e.target.closest("[data-bmore]")){blogAll=true;renderBlog();return}
      if(e.target.closest("a"))return;
      var card=e.target.closest("[data-bidx],[data-bopen]");if(!card)return;
      var i=+(card.dataset.bopen!=null?card.dataset.bopen:card.dataset.bidx);
      openPostModal(blogPosts[i]);
    };
  }
  function mdToSimpleHtml(txt){
    return String(txt||"").split(/\n\n+/).map(function(blk){
      blk=blk.trim();if(!blk)return"";
      if(/^###\s+/.test(blk))return"<h4>"+esc(blk.replace(/^###\s+/,""))+"</h4>";
      if(/^##\s+/.test(blk))return"<h3>"+esc(blk.replace(/^##\s+/,""))+"</h3>";
      if(/^- /.test(blk)){
        return"<ul>"+blk.split("\n").map(function(li){return"<li>"+esc(li.replace(/^- /,""))+"</li>"}).join("")+"</ul>";
      }
      return"<p>"+esc(blk).replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/\*([^*]+)\*/g,"<em>$1</em>")+"</p>";
    }).join("");
  }
  function openPostModal(p){
    var dlg=$("postDlg"),body=$("postDlgBody");if(!dlg||!body||!p)return;
    var catLbl=blogCatLabel(p.category);
    var content=p.is_html?p.body:mdToSimpleHtml(p.body);
    body.innerHTML='<div class="postd-h"><div><div class="meta">'+esc(catLbl)+' · '+esc(String(p.published_at||"").slice(0,10))+'</div><h2>'+esc(p.title)+'</h2></div><button type="button" class="ico-btn" id="postDlgX" aria-label="'+esc(tr("close"))+'"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button></div>'+
      '<div class="postd-b">'+content+'</div>'+
      '<div class="postd-f"><a class="btn line" href="https://blog.gowithdme.com/'+esc(p.category||"berita")+'/'+esc(p.slug)+'">'+esc(tr("blog_all"))+'</a><button type="button" class="btn pri" id="postDlgClose">'+esc(tr("close"))+'</button></div>';
    dlg.showModal();
    $("postDlgX").onclick=function(){dlg.close()};
    $("postDlgClose").onclick=function(){dlg.close()};
    dlg.onclick=function(e){if(e.target===dlg)dlg.close()};
  }

  /* ---- Deals & Partners Tab ---- */
  function renderDeals(){
    var grid=$("dealsGrid");if(!grid||!C.MONETIZE)return;
    var deals=C.MONETIZE.PARTNER_DEALS||[],aff=C.MONETIZE.AFFILIATE||{};
    var clk=+localStorage.getItem("gwm_aff_clicks")||0;
    if($("dealsClicks"))$("dealsClicks").textContent=tr("deals_clicks",{n:clk});
    grid.innerHTML=deals.map(function(dl){
      var title=L==="en"?dl.title_en:dl.title_id;
      var desc=L==="en"?dl.desc_en:dl.desc_id;
      var badge=L==="en"?dl.badge_en:dl.badge_id;
      var price=L==="en"?dl.price_en:dl.price_id;
      var cta=L==="en"?dl.cta_en:dl.cta_id;
      var href=dl.url==="#monetize"?"#promo":dl.url;
      if(/^https?:\/\//i.test(href)&&MC)href=MC.buildPartnerTicketUrl(href,dl.id,aff);
      var ext=/^https?:\/\//i.test(href)?' target="_blank" rel="noopener noreferrer"':"";
      return'<article class="deal-card"><div class="deal-top"><span class="deal-part">'+esc(dl.partner)+'</span><span class="deal-tag">'+esc(badge)+'</span></div>'+
        '<h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p>'+
        '<div class="deal-meta"><span>'+esc(dl.city)+'</span><span> · <b>'+esc(price)+'</b></span></div>'+
        '<div class="deal-act"><a class="btn sm pri" href="'+esc(href)+'"'+ext+' data-deal="'+esc(dl.id)+'">'+esc(cta)+'</a></div>'+
      '</article>';
    }).join("");
    grid.onclick=function(e){
      var a=e.target.closest("[data-deal]");if(!a)return;
      try{var n=(+localStorage.getItem("gwm_aff_clicks")||0)+1;localStorage.setItem("gwm_aff_clicks",String(n));if($("dealsClicks"))$("dealsClicks").textContent=tr("deals_clicks",{n:n})}catch(ex){}
      if(a.getAttribute("href")==="#promo"){e.preventDefault();switchTab("promo",true)}
    };
  }

  /* ---- Promote & Monetize ROI Calculator + Booking Form ---- */
  var promoInited=false,selTier="city_spotlight";
  function initPromo(){
    var tiersBox=$("promoTiers"),citySel=$("promoCity"),weeksSel=$("promoWeeks");
    if(!tiersBox||!MC)return;
    if(!promoInited){
      promoInited=true;
      var allCities=[];Object.keys(REG).forEach(function(p){allCities=allCities.concat(REG[p])});
      allCities.sort();
      citySel.innerHTML=allCities.map(function(c){return'<option value="'+esc(c)+'">'+esc(c)+'</option>'}).join("");
      var cur=curLoc();citySel.value=(cur.city&&cur.city!=="semua"&&GEO[cur.city])?cur.city:"Bandung";
      tiersBox.onclick=function(e){
        var b=e.target.closest("[data-tier]");if(!b)return;
        selTier=b.dataset.tier;renderPromo();
      };
      citySel.onchange=renderPromo;weeksSel.onchange=renderPromo;
      var form=$("promoForm");
      if(form)form.onsubmit=handlePromoSubmit;
    }
    renderPromo();
  }
  function promoTierMeta(id){
    if(id==="free")return{name:tr("promo_tier_free"),perks:tr("promo_tier_free_d")};
    if(id==="national_portal")return{name:tr("promo_tier_nat"),perks:tr("promo_tier_nat_d")};
    return{name:tr("promo_tier_city"),perks:tr("promo_tier_city_d")};
  }
  function renderPromo(){
    var tiersBox=$("promoTiers"),estBox=$("promoEstBox"),citySel=$("promoCity"),weeksSel=$("promoWeeks");
    if(!tiersBox||!estBox||!MC)return;
    var order=["free","city_spotlight","national_portal"].filter(function(id){return!!MC.PROMO_TIERS[id]});
    tiersBox.innerHTML=order.map(function(id){
      var t=MC.PROMO_TIERS[id],meta=promoTierMeta(id);
      var pr=t.pricePerWeekIdr?(MC.formatRupiah(t.pricePerWeekIdr)+"/mg"):(L==="en"?"Free":"Gratis");
      return'<button type="button" class="tier-opt'+(selTier===id?" on":"")+'" data-tier="'+esc(id)+'">'+
        '<div class="tier-h"><b>'+esc(meta.name)+'</b><span>'+esc(pr)+'</span></div>'+
        '<small>'+esc(meta.perks)+'</small>'+
      '</button>';
    }).join("");
    if(!weeksSel.querySelector('option[value="12"]')){var o12=d.createElement("option");o12.value="12";o12.textContent="12";weeksSel.appendChild(o12)}
    var est=MC.estimatePromoCampaign({tierId:selTier,weeks:+weeksSel.value||1,city:citySel.value||"Bandung"});
    var nl=tr("numloc"),rp=MC.formatRupiah,free=!est.totalCostIdr;
    function rng(a,b){return a.toLocaleString(nl)+"\u2013"+b.toLocaleString(nl)}
    var extra="";
    if(!free){
      extra='<ul class="est-more">'+
        '<li><span>'+esc(trf("promo_cpc","Biaya per klik","Cost per click"))+'</span><b class="mono">\u2248 '+esc(rp(est.estCpcIdr))+'</b></li>'+
        '<li><span>'+esc(trf("promo_perday","Biaya per hari","Cost per day"))+'</span><b class="mono">'+esc(rp(est.costPerDayIdr))+'</b></li>'+
        '<li><span>'+esc(trf("promo_cpm","Per 1.000 tayangan","Per 1,000 impressions"))+'</span><b class="mono">'+esc(rp(est.cpmIdr))+'</b></li>'+
      '</ul>';
    }
    var presets=[150000,500000,1000000,2000000].map(function(b){
      return'<button type="button" class="bud-chip" data-budget="'+b+'">'+esc(rp(b))+'</button>';
    }).join("");
    var nat=selTier==="national_portal";
    estBox.innerHTML='<div class="est-grid">'+
      '<div><span>'+esc(tr("promo_reach"))+'</span><b class="mono">'+esc(rng(est.impressionsLow,est.impressionsHigh))+'</b></div>'+
      '<div><span>'+esc(tr("promo_clicks"))+'</span><b class="mono">'+esc(rng(est.clicksLow,est.clicksHigh))+'</b></div>'+
      '<div><span>'+esc(tr("promo_total"))+'</span><b class="mono">'+esc(rp(est.totalCostIdr))+'</b></div>'+
    '</div>'+extra+(est.discountPct?'<p class="est-disc">'+esc(tr("promo_disc",{p:est.discountPct}))+'</p>':"")+
    '<div class="est-bud"><small>'+esc(trf("promo_budget_h","Punya anggaran? Pilih, kami sarankan paketnya:","Got a budget? Pick one and we suggest a plan:"))+'</small><div class="bud-chips" data-nat="'+(nat?1:0)+'">'+presets+'</div></div>';
    estBox.onclick=function(e){
      var b=e.target.closest("[data-budget]");if(!b)return;
      var rec=MC.recommendPromoTier(+b.dataset.budget,selTier==="national_portal"?"national":"local");
      selTier=rec.tierId;
      var w=[12,8,4,2,1].filter(function(n){return n<=rec.weeks})[0]||1;
      weeksSel.value=String(w);
      renderPromo();
    };
  }
  var promoBusy=false;
  var PROMO_PKG_ID={free:"Listing Komunitas (Gratis)",city_spotlight:"City Spotlight",national_portal:"Banner Nasional (Portal Hero)"};
  function promoShowErr(res,key,args){res.hidden=false;res.className="promo-res err";res.textContent=tr(key,args)}
  function promoShowOk(res,okKey,code,msgTxt,synced){
    var waHref="https://wa.me/"+(C.CONTACT_WA||"6282243562960")+"?text="+encodeURIComponent(msgTxt);
    var mailHref="mailto:"+(C.CONTACT_EMAIL||"halo@gowithdme.com")+"?subject="+encodeURIComponent("Order Promosi "+code)+"&body="+encodeURIComponent(msgTxt);
    res.hidden=false;res.className="promo-res "+(synced?"ok":"warn");
    res.innerHTML='<p>'+esc(tr(okKey,{code:code}))+'</p><div class="promo-res-act"><a class="btn sm pri" target="_blank" rel="noopener noreferrer" href="'+esc(waHref)+'">'+esc(tr("promo_wa_send"))+'</a><a class="btn sm line" href="'+esc(mailHref)+'">'+esc(tr("promo_mail_send"))+'</a></div>';
  }
  /* ---- Pembayaran Midtrans (Snap). Harga dihitung ulang di server (Edge Function midtrans); browser hanya kirim kode order. ---- */
  function midOn(){return C.MIDTRANS_ENABLED===true&&!!C.MIDTRANS_CLIENT_KEY&&!!C.SUPABASE_URL}
  function loadSnap(){
    if(window.snap)return Promise.resolve();
    return new Promise(function(ok,no){
      var s=d.createElement("script");
      s.src=(C.MIDTRANS_ENV==="production"?"https://app.midtrans.com":"https://app.sandbox.midtrans.com")+"/snap/snap.js";
      s.setAttribute("data-client-key",C.MIDTRANS_CLIENT_KEY);
      s.onload=function(){window.snap?ok():no()};s.onerror=no;d.head.appendChild(s);
    });
  }
  function payNote(res,cls,txt){res.hidden=false;res.className="promo-res "+cls;res.textContent=txt}
  function pollPaid(code,res,n){
    if(!window.sb||n>12)return;
    setTimeout(function(){
      Promise.resolve(window.sb.rpc("promo_order_status",{p_code:code})).then(function(r){
        var st=r&&r.data&&r.data.status;
        if(st==="paid")payNote(res,"ok",trf("promo_paid","Pembayaran diterima. Tim kami segera mengaktifkan promosimu. Kode: "+code,"Payment received. Our team will activate your promotion shortly. Code: "+code));
        else if(st==="failed")payNote(res,"err",trf("promo_pay_failed","Pembayaran gagal atau kedaluwarsa. Kirim ulang formulir untuk mencoba lagi.","Payment failed or expired. Submit the form again to retry."));
        else pollPaid(code,res,n+1);
      },function(){});
    },n===0?2000:5000);
  }
  function startPayment(code,res){
    payNote(res,"warn",trf("promo_pay_open","Membuka pembayaran...","Opening payment..."));
    fetch(C.SUPABASE_URL+"/functions/v1/midtrans/pay",{method:"POST",headers:{"Content-Type":"application/json",apikey:C.SUPABASE_ANON_KEY},body:JSON.stringify({code:code})})
      .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
      .then(function(x){
        if(!x.ok||!x.j.token){payNote(res,"err",x.j&&x.j.error?String(x.j.error):trf("promo_pay_err","Pembayaran belum bisa dibuka. Hubungi kami lewat WhatsApp.","Payment could not open. Contact us on WhatsApp."));return}
        return loadSnap().then(function(){
          window.snap.pay(x.j.token,{
            onSuccess:function(){payNote(res,"ok",trf("promo_pay_done","Pembayaran diproses. Status diperbarui otomatis.","Payment is being processed. Status updates automatically."));pollPaid(code,res,0)},
            onPending:function(){payNote(res,"warn",trf("promo_pay_wait","Menunggu pembayaran. Selesaikan sesuai instruksi; status diperbarui otomatis.","Waiting for payment. Finish as instructed; status updates automatically."));pollPaid(code,res,0)},
            onError:function(){payNote(res,"err",trf("promo_pay_err","Pembayaran belum bisa dibuka. Hubungi kami lewat WhatsApp.","Payment could not open. Contact us on WhatsApp."))},
            onClose:function(){payNote(res,"warn",trf("promo_pay_closed","Pembayaran ditutup. Order "+code+" tetap tersimpan; kirim ulang formulir untuk membayar.","Payment closed. Order "+code+" is saved; submit the form again to pay."))}
          });
        });
      })
      .catch(function(){payNote(res,"err",trf("promo_pay_err","Pembayaran belum bisa dibuka. Hubungi kami lewat WhatsApp.","Payment could not open. Contact us on WhatsApp."))});
  }
  function handlePromoSubmit(e){
    e.preventDefault();
    if(promoBusy)return;
    var res=$("promoResult");if(!res||!MC)return;
    var city=$("promoCity").value||"Bandung",weeks=+$("promoWeeks").value||1;
    var f={org:$("prOrg").value,title:$("prTitle").value,wa:$("prWa").value,note:$("prNote").value,tierId:selTier,city:city};
    var v=MC.validatePromoLead(f);
    if(!v.ok){
      promoShowErr(res,v.field==="org"?"promo_err_name":v.field==="title"?"promo_err_title":"promo_err_wa");
      var fid={org:"prOrg",title:"prTitle",wa:"prWa"}[v.field];if(fid&&$(fid).focus)$(fid).focus();
      return;
    }
    var est=MC.estimatePromoCampaign({tierId:selTier,weeks:weeks,city:city});
    var btn=$("promoForm").querySelector('button[type="submit"]'),btnTxt=btn?btn.textContent:"";
    promoBusy=true;if(btn){btn.disabled=true;btn.textContent=tr("promo_sending")}
    res.hidden=true;
    var args=MC.buildSponsorLeadArgs(f,est);
    var canSend=!!window.sb&&C.SPONSOR_LEADS_ENABLED!==false;
    var call=canSend?Promise.resolve(window.sb.rpc("submit_sponsor_lead",args)).then(function(r){return r},function(err){return{error:err||{message:"network"}}}):Promise.resolve({error:{message:"offline"}});
    call.then(function(r){
      promoBusy=false;if(btn){btn.disabled=false;btn.textContent=btnTxt}
      var err=r&&r.error;
      /* P0001 = penolakan sengaja dari fungsi SQL (validasi / pembatas laju): tampilkan, jangan buat kode palsu */
      if(err&&err.code==="P0001"){
        promoShowErr(res,/terlalu banyak/i.test(err.message||"")?"promo_err_rate":"promo_err_server",{why:err.message||""});
        return;
      }
      var synced=!err&&r&&r.data&&r.data.code;
      var code=synced?String(r.data.code):MC.buildPromoOrderCode(city,selTier);
      var msgTxt=MC.buildPromoMessage({code:code,synced:!!synced,org:f.org,title:f.title,pkgName:PROMO_PKG_ID[selTier],tierId:selTier,weeks:weeks,city:city,totalCostIdr:est.totalCostIdr,wa:v.wa,note:f.note});
      try{
        var prev=JSON.parse(localStorage.getItem("gwm_promo_orders")||"[]");
        prev.unshift({code:code,org:f.org.trim(),title:f.title.trim(),wa:v.wa,note:f.note.trim(),tier:selTier,city:city,weeks:weeks,totalIdr:est.totalCostIdr,synced:!!synced,createdAt:new Date().toISOString()});
        localStorage.setItem("gwm_promo_orders",JSON.stringify(prev.slice(0,12)));
      }catch(ex){}
      promoShowOk(res,synced?"promo_ok":"promo_ok_offline",code,msgTxt,!!synced);
      if(synced&&$("promoForm"))$("promoForm").reset();
      /* paket berbayar + Midtrans aktif + order tercatat di server: langsung buka pembayaran (hasil pembayaran menggantikan pesan WA/email di kotak hasil) */
      if(synced&&selTier!=="free"&&midOn())startPayment(code,res);
    });
  }

  /* ---- Kartu "Paling sering manggung" v2: foto artis, tren vs minggu lalu, event terdekat, kota terbanyak, filter, waktu update.
     Semua angka dihitung dari data event asli (IB_Api.events). "Minggu lalu" = foto keadaan 7 hari lalu: hanya event yang sudah terdaftar
     (published_at/created_at) saat itu dan masih aktif/masuk periode saat itu. Foto dari tabel artist_photos (status approved, publik). ---- */
  var TA={scope:"aktif",photos:null,photoReq:false,bound:false};
  var TA_MON={id:["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],en:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]};
  var taFmtDay=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta"});
  var taFmtHM=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Jakarta",hour:"2-digit",minute:"2-digit",hour12:false});
  function taT(a,b){return L==="en"?b:a}
  function taAdd(iso,n){return new Date(Date.parse(iso+"T00:00:00Z")+n*864e5).toISOString().slice(0,10)}
  function taEnd(e){return e.end_date||e.event_date}
  function taAdded(e){var s=e&&(e.published_at||e.created_at);if(!s)return"";var t=new Date(s);return isNaN(t.getTime())?"":taFmtDay.format(t)}
  function taDay(iso){var p=String(iso||"").split("-");return p.length<3?"":(+p[2])+" "+TA_MON[L][+p[1]-1]}
  function taIn(e,T,scope){
    var s=e.event_date,en=taEnd(e);if(!s)return false;
    if(scope==="30hari")return s<=T&&en>=taAdd(T,-29);
    if(scope==="minggu"){var dow=(new Date(T+"T00:00:00Z").getUTCDay()+6)%7,ws=taAdd(T,-dow),we=taAdd(ws,6);return s<=we&&en>=ws}
    return en>=T;
  }
  function taRank(evs,F,T,scope,min,cut){
    var map={};
    evs.forEach(function(e){
      if(!e||!taIn(e,T,scope))return;
      if(cut&&taAdded(e)>cut)return;
      var seen={};
      (F.artists(e)||[]).forEach(function(a){
        if(!a||!a.k||seen[a.k])return;seen[a.k]=1;
        var m=map[a.k]||(map[a.k]={key:a.k,label:a.label,events:0,cm:{}});
        m.events++;if(e.city)m.cm[e.city]=(m.cm[e.city]||0)+1;
      });
    });
    var arr=Object.keys(map).map(function(k){var m=map[k];m.cities=Object.keys(m.cm).length;return m}).filter(function(m){return m.events>=min});
    arr.sort(function(a,b){return b.events-a.events||b.cities-a.cities||a.label.localeCompare(b.label)});
    arr.forEach(function(m,i){m.rank=i+1});
    return arr;
  }
  function taTopCity(m){var best="",bn=0;Object.keys(m.cm).sort().forEach(function(c){if(m.cm[c]>bn){bn=m.cm[c];best=c}});return{city:best,n:bn}}
  function taNext(base,F,key,T){
    var mine=base.filter(function(e){return e&&e.event_date&&(F.artists(e)||[]).some(function(a){return a.k===key})});
    var act=mine.filter(function(e){return taEnd(e)>=T}).sort(function(a,b){
      var x=a.event_date<T?T:a.event_date,y=b.event_date<T?T:b.event_date;
      return x<y?-1:x>y?1:(a.event_date<b.event_date?-1:a.event_date>b.event_date?1:0)});
    if(act.length)return{ev:act[0],past:false};
    var past=mine.sort(function(a,b){var x=taEnd(a),y=taEnd(b);return x<y?1:x>y?-1:0});
    return past.length?{ev:past[0],past:true}:null;
  }
  function taTrend(m,prev,prevBy,curBy,scope){
    if(!prev.length)return null;
    var p=prevBy[m.key];
    if(!p)return{k:"new",d:0,why:taT("Baru masuk peringkat ("+m.events+" event di "+m.cities+" kota).","New in the ranking ("+m.events+" events in "+m.cities+" cities).")};
    var d=p.rank-m.rank,dEv=m.events-p.events,dCt=m.cities-p.cities,why="";
    if(d>0){
      if(dCt>=2)why=taT("Naik karena tur bertambah "+dCt+" kota dibanding minggu lalu ("+p.cities+" \u2192 "+m.cities+" kota).","Up because the tour grew by "+dCt+" cities since last week ("+p.cities+" \u2192 "+m.cities+").");
      else if(dEv>0)why=taT("Naik karena bertambah "+dEv+" event dibanding minggu lalu ("+p.events+" \u2192 "+m.events+").","Up because it gained "+dEv+" event"+(dEv>1?"s":"")+" since last week ("+p.events+" \u2192 "+m.events+").");
      else why=taT("Naik karena event artis di atasnya berkurang.","Up because the artists above lost events.");
      return{k:"up",d:d,why:why};
    }
    if(d<0){
      if(dEv<0)why=scope==="aktif"||scope==="kota"?taT("Turun karena "+(-dEv)+" event sudah selesai ("+p.events+" \u2192 "+m.events+").","Down because "+(-dEv)+" event"+(dEv<-1?"s":"")+" ended ("+p.events+" \u2192 "+m.events+")."):taT("Turun karena berkurang "+(-dEv)+" event di periode ini ("+p.events+" \u2192 "+m.events+").","Down: "+(-dEv)+" fewer event"+(dEv<-1?"s":"")+" in this period ("+p.events+" \u2192 "+m.events+").");
      else why=taT("Turun karena dilewati artis lain.","Down because other artists moved ahead.");
      return{k:"down",d:-d,why:why};
    }
    return{k:"same",d:0,why:taT("Posisi sama seperti minggu lalu.","Same position as last week.")};
  }
  /* inti hitungan (murni, tanpa DOM) */
  function taBuild(all,F,T,scope,locEvs,limit){
    var base=scope==="kota"?(locEvs||[]):all,min=(scope==="minggu"||scope==="kota")?1:2;
    var cur=taRank(base,F,T,scope,min,""),cut=taAdd(T,-7),prev=taRank(base,F,cut,scope,min,cut),curBy={},prevBy={};
    cur.forEach(function(m){curBy[m.key]=m});prev.forEach(function(m){prevBy[m.key]=m});
    return cur.slice(0,limit||5).map(function(m){
      var tc=taTopCity(m);
      return{key:m.key,label:m.label,rank:m.rank,events:m.events,cities:m.cities,topCity:tc.city,topN:tc.n,
        next:taNext(base,F,m.key,T),trend:taTrend(m,prev,prevBy,curBy,scope)};
    });
  }
  function taLastUpdate(all){
    var mx=0;all.forEach(function(e){var s=e&&(e.published_at||e.created_at);if(!s)return;var t=Date.parse(s);if(t>mx)mx=t});
    if(!mx)return"";
    var dt=new Date(mx),day=taFmtDay.format(dt),T=taFmtDay.format(new Date()),hm=taFmtHM.format(dt);
    var w=day===T?taT("Hari ini","Today"):day===taAdd(T,-1)?taT("Kemarin","Yesterday"):taDay(day);
    return w+", "+hm+" WIB";
  }
  function taPhotoUrl(label,F){var m=TA.photos||{};return m[F.slug(label)]||m[F.norm(label)]||""}
  function taSavePhotos(m){try{localStorage.setItem("gwm_ta_ph2",JSON.stringify({t:Date.now(),m:m}))}catch(e){}}
  function taLoadPhotos(F){
    if(TA.photos||TA.photoReq)return;
    try{var s=JSON.parse(localStorage.getItem("gwm_ta_ph2")||"null");if(s&&s.m&&Date.now()-s.t<216e5){TA.photos=s.m;return}}catch(e){}
    if(!window.sb||!C.SUPABASE_URL)return;
    TA.photoReq=true;
    var base=C.SUPABASE_URL+"/storage/v1/object/public/artist-photos/";
    /* Sama dengan halaman artis: foto dari link Spotify (artist_spotify_photo) lebih dulu, lalu foto unggahan yang disetujui. */
    var pSp=Promise.resolve(window.sb.from("artist_spotify_photo").select("image_url,artists(slug,name,nama_panggung)").eq("status","ok").limit(1000)).then(function(r){
      var m={};((r&&r.data)||[]).forEach(function(x){var a=[].concat(x.artists||[])[0];if(!a||!x.image_url)return;
        [a.slug,a.name&&F.slug(a.name),a.nama_panggung&&F.slug(a.nama_panggung)].forEach(function(k){if(k&&!m[k])m[k]=x.image_url})});
      return m;
    },function(){return {}});
    var pUp=Promise.resolve(window.sb.from("artist_photos").select("artist_id,storage_path,is_main").eq("status","approved").limit(300)).then(function(r){
      var rows=(r&&r.data)||[],ids=[],best={};
      rows.forEach(function(x){if(!x.artist_id||!x.storage_path)return;var b=best[x.artist_id];if(!b||(x.is_main&&!b.is_main))best[x.artist_id]=x;if(ids.indexOf(x.artist_id)<0)ids.push(x.artist_id)});
      if(!ids.length)return{};
      return Promise.resolve(window.sb.from("artists").select("id,name,slug,nama_panggung").in("id",ids)).then(function(r2){
        var m={};
        ((r2&&r2.data)||[]).forEach(function(a){
          var p=best[a.id];if(!p)return;
          var url=base+String(p.storage_path).split("/").map(encodeURIComponent).join("/");
          [a.slug,a.name&&F.slug(a.name),a.nama_panggung&&F.slug(a.nama_panggung)].forEach(function(k){if(k&&!m[k])m[k]=url});
        });
        return m;
      });
    },function(){return {}});
    Promise.all([pSp,pUp]).then(function(v){
      var m={},k;for(k in v[1])m[k]=v[1][k];for(k in v[0])m[k]=v[0][k];
      taSavePhotos(m);TA.photos=m;renderTopArtists();
    },function(){TA.photos={}});
  }
  function taInitials(s){var w=String(s).replace(/[^\w\s]/g,"").trim().split(/\s+/);return((w[0]||"?").charAt(0)+(w.length>1?w[1].charAt(0):"")).toUpperCase()}
  function taHue(s){var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))%360;return h}
  function taAvatar(label,url){
    return'<span class="ta-av" style="background:hsl('+taHue(label)+',42%,36%)" aria-hidden="true"><i>'+esc(taInitials(label))+'</i>'+
      (url?'<img src="'+esc(url)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">':"")+'</span>';
  }
  function taEvHref(e){return e.slug?("e/"+encodeURIComponent(e.slug)):("event?e="+encodeURIComponent(e.id))}
  function renderTopArtists(){
    var F=window.IB_Facets,box=$("nvTopArtists");
    if(!F||!window.IB_Api||!window.IB_Api.events)return;
    var all=window.IB_Api.events()||[],T=taFmtDay.format(new Date()),scope=TA.scope,loc=curLoc();
    var locSet=!!((loc.city&&loc.city!=="semua")||loc.prov||loc.macro),locEvs=null,locLbl="";
    if(scope==="kota"&&locSet&&PC&&PC.filterEventsByLocation){
      var o={city:loc.city&&loc.city!=="semua"?loc.city:"",prov:loc.prov||"",macro:loc.macro||"",radiusKm:o_r(loc)};
      locEvs=PC.filterEventsByLocation(all,o,REG,GEO,MAC);
      locLbl=formatLocLabel({city:o.city||"semua",prov:o.prov,macro:o.macro,radiusKm:o.city?o.radiusKm:0});
    }
    function o_r(l){return l.city&&l.city!=="semua"?(l.radiusKm>0?l.radiusKm:50):0}
    var top=taBuild(all,F,T,scope,locEvs,5);
    if(!top.length&&scope==="aktif"){if(box)box.hidden=true;return}
    if(!box){
      var anchor=$("nvSponsorCard");if(!anchor||!anchor.parentNode)return;
      box=d.createElement("section");box.className="nvc nvc-artists";box.id="nvTopArtists";
      anchor.parentNode.insertBefore(box,anchor);
    }
    if(!TA.bound){
      TA.bound=true;
      box.addEventListener("click",function(e){
        var b=e.target.closest("[data-ta]");
        if(b){var v=b.getAttribute("data-ta");TA.scope=TA.scope===v?"aktif":v;renderTopArtists();return}
        if(e.target.closest("[data-ta-loc]")){var op=$("railLocOpen");if(op)op.click()}
        if(e.target.closest("[data-ta-share]")){
          var su=location.origin+"/"+L+"/paling-sering-manggung",st=taT("Peringkat artis paling sering manggung di Indonesia","Most frequent performers in Indonesia");
          if(navigator.share)navigator.share({title:st,text:st,url:su}).catch(function(){});else location.href=su+"#psmShare";
        }
      });
      box.addEventListener("error",function(e){var t=e.target;if(t&&t.tagName==="IMG")t.hidden=true},true);
    }
    taLoadPhotos(F);
    box.hidden=false;
    var subs={aktif:taT("Artis di line-up event aktif terbanyak.","Artists in the most active line-ups."),
      "30hari":taT("Artis yang paling sering manggung dalam 30 hari terakhir.","Artists on stage most often in the last 30 days."),
      minggu:taT("Artis dengan event terbanyak pekan ini (Senin\u2013Minggu).","Artists with the most events this week (Mon\u2013Sun)."),
      kota:locSet?taT("Artis dengan event aktif terbanyak di "+locLbl+".","Artists with the most active events in "+locLbl+"."):taT("Atur lokasi untuk melihat artis di kotamu.","Set your location to see artists near you.")};
    var chips=[["30hari",taT("30 Hari Terakhir","Last 30 Days")],["minggu",taT("Minggu Ini","This Week")],["kota",taT("Kota Kamu","Your City")]].map(function(c){
      return'<button type="button" data-ta="'+c[0]+'" aria-pressed="'+(scope===c[0])+'"'+(scope===c[0]?' class="on"':"")+'>'+esc(c[1])+'</button>';
    }).join("");
    var crown={aktif:taT("RAJA PANGGUNG MINGGU INI","STAGE KING THIS WEEK"),minggu:taT("RAJA PANGGUNG MINGGU INI","STAGE KING THIS WEEK"),
      "30hari":taT("RAJA PANGGUNG 30 HARI","STAGE KING \u00b7 30 DAYS"),kota:taT("RAJA PANGGUNG KOTAMU","STAGE KING \u00b7 YOUR CITY")}[scope];
    var list;
    if(!top.length){
      list='<li class="ta-empty">'+(scope==="kota"&&!locSet?'<button type="button" class="ta-setloc" data-ta-loc="1">'+esc(taT("Atur lokasi","Set location"))+'</button>':esc(taT("Belum ada artis di periode ini.","No artists in this period yet.")))+'</li>';
    }else list=top.map(function(a){
      var tr_=a.trend,tg="";
      if(tr_){
        tg=tr_.k==="new"?'<span class="ta-tr new">NEW</span>':
           tr_.k==="up"?'<span class="ta-tr up" aria-label="'+esc(taT("naik "+tr_.d+" peringkat","up "+tr_.d))+'">\u25B2 '+tr_.d+'</span>':
           tr_.k==="down"?'<span class="ta-tr down" aria-label="'+esc(taT("turun "+tr_.d+" peringkat","down "+tr_.d))+'">\u25BC '+tr_.d+'</span>':
           '<span class="ta-tr same" aria-label="'+esc(taT("tetap","unchanged"))+'">\u2013</span>';
      }
      var sub="";
      if(a.cities>1&&a.topN<2)sub=esc(taT("Tersebar di "+a.cities+" kota","Spread across "+a.cities+" cities"));
      else if(a.topCity)sub=esc(taT("Paling sering di: ","Most often in: "))+'<b>'+esc(a.topCity)+'</b> ('+a.topN+'\u00d7)';
      var nx="";
      if(a.next){
        var ev=a.next.ev,s=ev.event_date,lab=a.next.past?taDay(taEnd(ev)):(s<T?taT("berlangsung","ongoing"):s===T?taT("hari ini","today"):taDay(s));
        nx='<a class="ta-next" href="'+esc(taEvHref(ev))+'"><span>'+esc(a.next.past?taT("Event terakhir: ","Latest event: "):taT("Event terdekat: ","Next event: "))+'</span><b>'+esc((ev.city?ev.city+", ":"")+lab)+'</b></a>';
      }
      var top1=a.rank===1;
      return'<li class="ta-it'+(top1?" ta-top":"")+'">'+
        '<a class="ta-main" href="event?artis='+encodeURIComponent(F.slug(a.label))+'"><span class="ta-n">'+a.rank+'</span>'+taAvatar(a.label,taPhotoUrl(a.label,F))+
        '<span class="ta-tx">'+(top1?'<em class="ta-crown">\uD83D\uDC51 '+esc(crown)+'</em>':"")+'<span class="ta-nm"><b>'+esc(a.label)+'</b>'+tg+'</span>'+
        '<small>'+esc(cnt(a.events,"event","event","events"))+' \u00b7 '+esc(cnt(a.cities,"kota","city","cities"))+'</small></span></a>'+
        (tr_&&tr_.why?'<p class="ta-why">'+esc(tr_.why)+'</p>':"")+(sub?'<p class="ta-sub">'+sub+'</p>':"")+nx+'</li>';
    }).join("");
    var upd=taLastUpdate(all);
    box.innerHTML='<h3 class="ta-hd"><span>'+esc(trf("rail_ta_h","Paling sering manggung","Most on stage"))+'</span>'+
      '<button type="button" class="ta-share" data-ta-share="1" aria-label="'+esc(taT("Bagikan peringkat ini","Share this ranking"))+'" title="'+esc(taT("Bagikan","Share"))+'"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg></button></h3>'+
      '<p class="meta" style="margin:0 0 8px">'+esc(subs[scope])+'</p>'+
      '<div class="ta-filter" role="group" aria-label="'+esc(taT("Filter periode","Period filter"))+'">'+chips+'</div>'+
      '<ol class="ta-list">'+list+'</ol>'+
      '<p class="ta-upd"><i class="ta-dot" aria-hidden="true"></i>'+(upd?esc(taT("Terakhir update: ","Last updated: ")+upd)+' \u00b7 ':"")+esc(taT("\u25B2\u25BC vs 7 hari lalu","\u25B2\u25BC vs 7 days ago"))+'</p>'+
      '<a class="ta-all" href="https://artis.gowithdme.com/'+L+'/'+(top.length>=3?(L==="en"?"most-on-stage":"paling-sering-manggung"):"")+'" target="_blank" rel="noopener">'+esc(trf("rail_ta_all","Lihat peringkat lengkap","See the full ranking"))+'</a>';
  }
  window.IB_TopArtistsPro={build:taBuild,lastUpdate:taLastUpdate};

  /* ---- Denyut Wilayah v2: filter periode, tren vs 7 hari lalu, artis & event terdekat per wilayah, sorotan kota sekitar.
     Semua angka dari data event asli. Memakai pembantu tanggal kartu artis (taIn dkk.) tanpa mengubahnya. ---- */
  var PU={scope:"aktif"};
  function puMacro(e){var p=e&&e.city?PC.resolveProvince(e.city,REG):"";return p?PC.resolveMacroRegion(p,MAC):""}
  function puTopArtist(evs,F){
    var m={};
    evs.forEach(function(e){var seen={};((F&&F.artists(e))||[]).forEach(function(a){
      if(!a||!a.k||seen[a.k])return;seen[a.k]=1;(m[a.k]||(m[a.k]={label:a.label,n:0})).n++})});
    var arr=Object.keys(m).map(function(k){return m[k]}).sort(function(a,b){return b.n-a.n||a.label.localeCompare(b.label)});
    if(!arr.length||arr[0].n<2)return null;
    return{label:arr[0].label,n:arr[0].n,ties:arr.filter(function(x){return x.n===arr[0].n}).length-1};
  }
  function puNext(evs,T){
    function at(e){return e.event_date<T?T:e.event_date}
    return evs.filter(function(e){return e&&e.event_date&&taEnd(e)>=T}).sort(function(a,b){
      return at(a).localeCompare(at(b))||a.event_date.localeCompare(b.event_date)||String(a.title).localeCompare(String(b.title))})[0]||null;
  }
  /* inti hitungan (murni, tanpa DOM). "7 hari lalu" = hanya event yang sudah terdaftar saat itu dan masuk periode saat itu. */
  function puBuild(all,F,T,scope,regionOf){
    var cut=taAdd(T,-7),cur={},prev={},next={},hasPrev=false;
    all.forEach(function(e){
      if(!e)return;var m=regionOf(e);if(!m)return;
      if(taIn(e,T,scope))(cur[m]||(cur[m]=[])).push(e);
      if(taIn(e,cut,scope)&&!(taAdded(e)>cut)){prev[m]=(prev[m]||0)+1;hasPrev=true}
      if(taEnd(e)>=T)(next[m]||(next[m]=[])).push(e);
    });
    return Object.keys(cur).map(function(m){
      var n=cur[m].length;
      return{macro:m,count:n,delta:hasPrev?n-(prev[m]||0):null,artist:puTopArtist(cur[m],F),next:puNext(next[m]||[],T)};
    }).sort(function(a,b){return b.count-a.count||a.macro.localeCompare(b.macro)});
  }
  function puHighlight(ranked){
    var has=ranked.filter(function(n){return n.events>0});
    if(!has.length)return null;
    var near=has.slice().sort(function(a,b){return a.distanceKm-b.distanceKm||b.events-a.events})[0];
    var busy=has.slice().sort(function(a,b){return b.events-a.events||a.distanceKm-b.distanceKm})[0];
    return{near:near,busy:busy,same:near.city===busy.city};
  }
  function puDate(e,T){var s=e.event_date;return s<T?taT("berlangsung","ongoing"):s===T?taT("hari ini","today"):taDay(s)}
  function puTrend(d){
    if(d===null)return"";
    var k=d>0?"up":d<0?"down":"same",txt=d>0?"\u25B2 "+d:d<0?"\u25BC "+(-d):"\u2013";
    var lab=d>0?taT("naik "+d+" event","up "+d):d<0?taT("turun "+(-d)+" event","down "+(-d)):taT("tetap","unchanged");
    return'<span class="ta-tr '+k+'" title="'+esc(lab)+'" aria-label="'+esc(lab)+'">'+txt+'</span>';
  }
  function renderPulse(){
    var bars=$("railPulseBars"),nearBox=$("railNearBox"),card=$("nvPulse");
    if(!bars||!card||!PC||!window.IB_Api||!IB_Api.events)return;
    var F=window.IB_Facets,all=IB_Api.events()||[],T=taFmtDay.format(new Date()),scope=PU.scope,loc=curLoc();
    var cityOn=!!(loc.city&&loc.city!=="semua"),locSet=cityOn||!!loc.prov||!!loc.macro;
    var chips=$("puFilter");
    if(!chips){chips=d.createElement("div");chips.id="puFilter";chips.className="ta-filter";chips.setAttribute("role","group");chips.setAttribute("aria-label",taT("Filter periode","Period filter"));bars.parentNode.insertBefore(chips,bars)}
    chips.innerHTML=[["30hari",taT("30 Hari Terakhir","Last 30 Days")],["minggu",taT("Minggu Ini","This Week")],["kota",taT("Kota Kamu","Your City")]].map(function(c){
      return'<button type="button" data-pu="'+c[0]+'" aria-pressed="'+(scope===c[0])+'"'+(scope===c[0]?' class="on"':"")+'>'+esc(c[1])+'</button>'}).join("");
    chips.onclick=function(e){var b=e.target.closest("[data-pu]");if(!b)return;var v=b.getAttribute("data-pu");PU.scope=PU.scope===v?"aktif":v;renderPulse()};

    var base=all;
    if(scope==="kota")base=locSet?PC.filterEventsByLocation(all,{city:cityOn?loc.city:"",prov:loc.prov||"",macro:loc.macro||"",radiusKm:cityOn?(loc.radiusKm>0?loc.radiusKm:50):0},REG,GEO,MAC):[];
    var meta=card.querySelector("p.meta");
    if(meta)meta.textContent={aktif:taT("Sebaran event aktif lintas pulau & akses cepat kota sekitar.","Active event density across regions and nearby city jumps."),
      "30hari":taT("Sebaran event 30 hari terakhir, termasuk yang sudah selesai.","Events in the last 30 days, including finished ones."),
      minggu:taT("Sebaran event pekan ini (Senin\u2013Minggu).","Events this week (Mon\u2013Sun)."),
      kota:taT("Event aktif di sekitar lokasimu.","Active events around your location.")}[scope];
    var rows=puBuild(base,F,T,scope,puMacro).slice(0,6),max=rows.length?rows[0].count:1;
    var hot={aktif:taT("WILAYAH TERPANAS MINGGU INI","HOTTEST REGION THIS WEEK"),minggu:taT("WILAYAH TERPANAS MINGGU INI","HOTTEST REGION THIS WEEK"),
      "30hari":taT("WILAYAH TERPANAS 30 HARI","HOTTEST REGION \u00b7 30 DAYS"),kota:""}[scope];
    if(!rows.length){
      bars.innerHTML=scope==="kota"&&!locSet?'<button type="button" class="ta-setloc" data-pu-loc="1">'+esc(taT("Atur lokasi","Set location"))+'</button>':
        '<p class="meta">'+esc(taT("Belum ada event di periode ini.","No events in this period yet."))+'</p>';
    }else bars.innerHTML=rows.map(function(r,i){
      var a=r.artist,ev=r.next;
      return'<div class="pu-it'+(i===0&&hot?" pu-hot":"")+'">'+(i===0&&hot?'<em class="pu-badge">\uD83D\uDD25 '+esc(hot)+'</em>':"")+
        '<button type="button" class="pulse-row" data-rmacro="'+esc(r.macro)+'">'+
          '<span class="pulse-lbl"><span>'+esc(r.macro)+'</span><span class="pu-num">'+puTrend(r.delta)+'<b class="mono">'+r.count+'</b></span></span>'+
          '<span class="pulse-trk"><i style="width:'+Math.max(8,Math.round(r.count/max*100))+'%"></i></span></button>'+
        (a?'<p class="pu-sub">'+esc(taT("Paling sering: ","Most often: "))+'<b>'+esc(a.label)+'</b> ('+a.n+'\u00d7)'+(a.ties?esc(taT(", seri dengan "+a.ties+" artis lain",", tied with "+a.ties+" more")):"")+'</p>':
           '<p class="pu-sub">'+esc(taT("Belum ada artis yang tampil 2\u00d7","No artist appears twice yet"))+'</p>')+
        (ev?'<a class="pu-next" href="'+esc(taEvHref(ev))+'">'+esc(taT("Event terdekat: ","Next event: "))+'<b>'+esc(ev.city+", "+puDate(ev,T))+'</b><span>'+esc(taT("Lihat","View"))+'</span></a>':"")+
      '</div>';
    }).join("");
    bars.onclick=function(e){
      if(e.target.closest("[data-pu-loc]")){var o=$("railLocOpen");if(o)o.click();return}
      var b=e.target.closest("[data-rmacro]");if(!b)return;
      if(IB_Api.setLocation)IB_Api.setLocation({city:"semua",prov:"",macro:b.dataset.rmacro,radiusKm:0});
    };

    var upd=$("puUpd");
    if(!upd){upd=d.createElement("p");upd.id="puUpd";upd.className="ta-upd";card.appendChild(upd)}
    var last=taLastUpdate(all);
    upd.innerHTML='<i class="ta-dot" aria-hidden="true"></i>'+(last?esc(taT("Terakhir update: ","Last updated: ")+last)+' \u00b7 ':"")+esc(taT("\u25B2\u25BC jumlah event vs 7 hari lalu","\u25B2\u25BC event count vs 7 days ago"));

    if(!nearBox)return;
    var isSet=!!(cityOn&&GEO[loc.city]),ref=isSet?loc.city:(C.DEFAULT_CITY||"Bandung");
    var period=all.filter(function(e){return e&&taIn(e,T,scope)}),live={};
    activeEvents().forEach(function(e){if(e.city)live[e.city]=1});
    var ranked=PC.rankNearbyByEvents(PC.getNearbyCities(ref,GEO,100),period);
    if(!ranked.length){nearBox.hidden=true;return}
    nearBox.hidden=false;
    var h=puHighlight(ranked);
    function pick(n,label){return'<button type="button" class="pu-pick" data-ncity="'+esc(n.city)+'"><em>'+esc(label)+'</em><b>'+esc(n.city)+'</b><small>'+n.distanceKm+' km \u00b7 '+esc(cnt(n.events,"event","event","events"))+'</small></button>'}
    var picks=!h?"":h.same?pick(h.near,taT("KOTA TERDEKAT + PALING RAME","NEAREST + BUSIEST CITY")):
      pick(h.near,taT("TERDEKAT YANG ADA EVENT","NEAREST WITH EVENTS"))+pick(h.busy,taT("PALING RAME","BUSIEST"));
    var picked=h?[h.near.city,h.busy.city]:[];
    var rest=ranked.filter(function(n){return picked.indexOf(n.city)<0}).slice(0,Math.max(0,6-(h?(h.same?1:2):0)));
    var hint=isSet?"":' <button type="button" class="near-set" id="railNearSet">'+esc(trf("rail_near_set","lokasi belum diatur \u2013 atur","location not set \u2013 set it"))+'</button>';
    nearBox.innerHTML='<h4>'+esc(tr("rail_near_h",{c:ref}))+hint+'</h4>'+(picks?'<div class="pu-picks">'+picks+'</div>':"")+'<div class="near-chips">'+rest.map(function(n){
      var dist=' <small>'+n.distanceKm+' km';
      if(n.events>0)return'<button type="button" data-ncity="'+esc(n.city)+'">'+esc(n.city)+dist+' \u00b7 '+esc(cnt(n.events,"event","event","events"))+'</small></button>';
      if(live[n.city])return'<button type="button" data-ncity="'+esc(n.city)+'">'+esc(n.city)+dist+' \u00b7 '+esc(taT("tidak ada di periode ini","none in this period"))+'</small></button>';
      return'<a class="pu-req" href="ajukan">'+esc(n.city)+dist+'</small><span>'+esc(taT("Belum ada event, yuk request di sini","No events yet, request one here"))+'</span></a>';
    }).join("")+'</div>';
    var setBtn=$("railNearSet");if(setBtn)setBtn.onclick=function(){var o=$("railLocOpen");if(o)o.click()};
    nearBox.onclick=function(e){
      var b=e.target.closest("[data-ncity]");if(!b)return;
      if(IB_Api.setLocation)IB_Api.setLocation({city:b.dataset.ncity,prov:"",macro:"",radiusKm:50});
    };
  }
  window.IB_PulsePro={build:puBuild,highlight:puHighlight};

  /* ---- Right Rail: Regional Pulse & Nearby Cities + Native Sponsor ---- */
  function renderRightRail(){
    var spBox=$("nvSponsorCard");
    renderPulse();
    renderTopArtists();
    if(spBox&&spBox.getAttribute("data-ad-state")!=="ad"&&C.MONETIZE&&C.MONETIZE.NATIVE_SPONSOR){
      var sp=C.MONETIZE.NATIVE_SPONSOR;
      spBox.innerHTML='<h3><span>'+esc(tr("rail_sponsor_h"))+'</span><span class="sp-tier-hint">'+esc(L==="en"?sp.tier_hint_en:sp.tier_hint_id)+'</span></h3>'+
        '<b>'+esc(L==="en"?sp.title_en:sp.title_id)+'</b>'+
        '<p>'+esc(L==="en"?sp.desc_en:sp.desc_id)+'</p>'+
        '<button type="button" class="btn pri block" id="railPromoGo">'+esc(L==="en"?sp.cta_en:sp.cta_id)+'</button>';
      $("railPromoGo").onclick=function(){switchTab("promo",true)};
    }
  }

  /* ---- Global event bindings ---- */
  function bindPortalNav(){
    var qscope=$("sxQuickScope");
    if(qscope){
      qscope.onclick=function(e){
        var bt=e.target.closest("[data-ptab]");if(bt){switchTab(bt.dataset.ptab,true);return}
        var bq=e.target.closest("[data-sq]");if(!bq)return;
        var inp=$("gq2");if(!inp)return;
        inp.value=bq.dataset.sq;inp.focus();
        inp.dispatchEvent(new Event("input",{bubbles:true}));
      };
    }
    var pTabs=$("portalTabs");
    if(pTabs){
      pTabs.onclick=function(e){
        var b=e.target.closest("[data-ptab]");if(!b)return;
        switchTab(b.dataset.ptab,false);
      };
    }
    d.addEventListener("click",function(e){
      var a=e.target.closest(".js-tab-link[data-ptab]");if(!a)return;
      if($("portalTabs")){
        e.preventDefault();
        var mm=$("mm");if(mm&&!mm.hidden){var closeBtn=mm.querySelector("[data-mmx]");if(closeBtn)closeBtn.click();}
        switchTab(a.dataset.ptab,true);
      }
    });
  }

  d.addEventListener("ib:ready",function(){
    updateLocBadges();
    renderRightRail();
    var h=(location.hash||"").replace(/^#/,"")||INIT_HASH;
    if(h==="blog"||h==="deals"||h==="promo")switchTab(h,true);
  });
  d.addEventListener("ib:render",function(){
    updateLocBadges();
    renderRightRail();
  });

  buildQuickMacroBar();
  bindLocationExplorer();
  bindPortalNav();
  updateLocBadges();
  renderRightRail();

  window.IB_PortalPro={openLoc:openLocModal,switchTab:switchTab,updateLoc:updateLocBadges};
})();
