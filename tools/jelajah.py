# Halaman jelajah (SEO + navigasi): /<bahasa>/kota/<kota>, /<bahasa>/bulan/<yyyy-mm>, /<bahasa>/kota/<kota>-<yyyy-mm>, hub /<bahasa>/jelajah.
# Dipanggil tools/build.py. Prinsip:
#  - Semua teks dihitung dari data event (jumlah, kategori, tanggal terdekat, harga yang tercantum). Tidak ada kalimat karangan.
#  - Halaman tipis tidak dibuat (ambang di bawah). Kota yang pernah ramai tetap punya halaman supaya alamatnya stabil.
#  - Fungsi plan() murni (tanpa berkas/jaringan) dan diuji di tests/jelajah.test.mjs.
import os,re,json,html as _h,unicodedata,datetime as _dt
import seo
import foot_seo as fs

MIN_KOTA_MENDATANG=3   # kota punya halaman bila >=3 event mendatang ...
MIN_KOTA_TOTAL=5       # ... atau >=5 event seluruhnya (arsip), supaya halaman tidak hilang-timbul tiap build
MIN_BULAN=5            # halaman bulan: >=5 event pada bulan itu
MIN_KOTA_BULAN=3       # halaman kota+bulan: >=3 event
MAX_PAST=8             # daftar "baru berlalu" di halaman kota
MAX_LIST=50            # batas ItemList JSON-LD

FULL={"id":["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],
      "en":["January","February","March","April","May","June","July","August","September","October","November","December"]}

def slug(n):
    t=unicodedata.normalize("NFKD",n or "").encode("ascii","ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+","-",t).strip("-")
def end(e): return (e.get("end_date") or e["event_date"])[:10]
def ym_label(l,ym):
    y,m=ym.split("-"); return f"{FULL[l][int(m)-1]} {y}"
def months_of(e):
    """Bulan (YYYY-MM) yang dilewati event; acara lintas bulan muncul di tiap bulannya (maks 3)."""
    s=e["event_date"][:7]; t=end(e)[:7]; y,m=int(s[:4]),int(s[5:7]); out=[]
    while True:
        k=f"{y:04d}-{m:02d}"; out.append(k)
        if k>=t or len(out)>=3: return out
        m+=1
        if m>12: y,m=y+1,1
def order(es): return sorted(es,key=lambda e:(e["event_date"][:10],e["title"]))

def plan(EV,now):
    """Halaman apa yang dibuat. EV: daftar event (dict), now: 'YYYY-MM-DD'. Hasil: {'kota':{slug:{name,up,past,all}}, 'bulan':{ym:[e]}, 'kombi':{(slug,ym):[e]}}."""
    ev=[e for e in EV if e.get("slug") and e.get("title") and e.get("event_date")]
    by={}
    for e in ev:
        if (e.get("city") or "").strip(): by.setdefault(e["city"].strip(),[]).append(e)
    kota={}
    for name,es in sorted(by.items()):
        up=[e for e in es if end(e)>=now]
        if len(up)<MIN_KOTA_MENDATANG and len(es)<MIN_KOTA_TOTAL: continue
        s=slug(name)
        if not s or s in kota: continue
        past=sorted([e for e in es if end(e)<now],key=lambda e:(e["event_date"][:10],e["title"]),reverse=True)[:MAX_PAST]
        kota[s]={"name":name,"up":order(up),"past":past,"all":order(es)}
    bulan={}
    for e in ev:
        for k in months_of(e):
            if k>=now[:7]: bulan.setdefault(k,[]).append(e)
    bulan={k:order(v) for k,v in bulan.items() if len(v)>=MIN_BULAN}
    kombi={}
    for s,c in kota.items():
        for e in c["all"]:
            for k in months_of(e):
                if k>=now[:7]: kombi.setdefault((s,k),[]).append(e)
    kombi={k:order(v) for k,v in kombi.items() if len(v)>=MIN_KOTA_BULAN}
    # arsip: event yang baru berlalu (<= 30 hari, sama dengan batas sitemap) dan tidak tampil di daftar kota mana pun -> tetap punya tautan masuk dari hub
    shown={e["slug"] for c in kota.values() for e in c["up"]+c["past"]}
    lim=(_dt.date.fromisoformat(now)-_dt.timedelta(days=30)).isoformat()
    arsip=sorted([e for e in ev if lim<=end(e)<now and e["slug"] not in shown],key=lambda e:(end(e),e["title"]),reverse=True)
    return {"now":now,"kota":kota,"bulan":bulan,"kombi":kombi,"arsip":arsip}

# ---------- alamat ----------
def u_kota(B,l,s): return f"{B}/{l}/kota/{s}"
def u_bulan(B,l,k): return f"{B}/{l}/bulan/{k}"
def u_kombi(B,l,s,k): return f"{B}/{l}/kota/{s}-{k}"
def u_hub(B,l): return f"{B}/{l}/jelajah"

# ---------- teks ----------
T={"id":{"home":"Beranda","hub":"Jelajah","all":"Buka semua event di GoWithDME","upc":"Event mendatang","past":"Baru berlalu","c_other":"Kota lain","m_other":"Bulan lain",
         "by_m":"Menurut bulan","by_c":"Menurut kota","faq":"Tanya jawab","end":"selesai","ev":"event","none":"Belum ada event mendatang yang tercatat. Pantau halaman ini; daftar diperbarui otomatis.",
         "note":"Cek ulang jadwal dan harga di kanal resmi penyelenggara sebelum membeli tiket.","browse":"Jelajah:","ev_city":"Event di {c}","all_m":"Semua event {m}","indonesia":"Indonesia","hub_all":"Jelajah semua event Indonesia"},
   "en":{"home":"Home","hub":"Browse","all":"Open all events on GoWithDME","upc":"Upcoming events","past":"Recently ended","c_other":"Other cities","m_other":"Other months",
         "by_m":"By month","by_c":"By city","faq":"FAQ","end":"ended","ev":"events","none":"No upcoming events are listed yet. Check back; this list updates automatically.",
         "note":"Please re-check schedule and price on the organizer's official channel before buying tickets.","browse":"Browse:","ev_city":"Events in {c}","all_m":"All events in {m}","indonesia":"Indonesia","hub_all":"Browse all events"}}

def title_of(l,e): return e.get("title_en") if l=="en" and e.get("title_en") else e["title"]

class Ctx:
    """Pembantu dari build.py (agar modul ini tidak bergantung pada build.py)."""
    def __init__(s,root,base,esc,fdate,cat,price_num):
        s.root,s.base,s.esc,s.fdate,s.cat,s.price_num=root,base,esc,fdate,cat,price_num

PL_EN={"konser":("concert","concerts"),"pameran":("exhibition","exhibitions"),"naikgunung":("hike","hikes"),"festival":("festival","festivals"),"komedi":("comedy show","comedy shows"),
       "seminar":("seminar or conference","seminars and conferences"),"meetup":("meetup","meetups"),"lainnya":("other event","other events")}
def _catname(c,l,k,v):
    if l=="en": a,b=PL_EN.get(k,(c.cat["en"].get(k,k).lower(),c.cat["en"].get(k,k).lower()+"s")); return a if v==1 else b
    return c.cat["id"].get(k,k).lower()
def _catlist(c,l,es):
    n={}
    for e in es: k=e.get("category") or "lainnya"; n[k]=n.get(k,0)+1
    return ", ".join(f"{v} {_catname(c,l,k,v)}" for k,v in sorted(n.items(),key=lambda x:(-x[1],x[0])))
def _rp(v): return "Rp"+f"{v:,}".replace(",",".")
def _when(c,l,e):
    sd=e["event_date"][:10]; ed=end(e)
    return c.fdate(l,sd)+(" – "+c.fdate(l,ed) if ed!=sd else "")
def _where(e):
    v=(e.get("venue") or "").strip(); ct=(e.get("city") or "").strip()
    return ", ".join(x for x in (v,ct) if x and not (x==ct and v.lower().endswith(ct.lower())))
def _prices(c,es):
    free=[e for e in es if c.price_num(e.get("price_label"))==0]
    paid=[e for e in es if (c.price_num(e.get("price_label")) or 0)>0]
    low=min(paid,key=lambda e:(c.price_num(e["price_label"]),e["event_date"])) if paid else None
    return free,low

def facts(c,l,es,now,kind,scope,when):
    """Kalimat pembuka, pertanyaan-jawaban, dan data terdekat. Semua dari event yang diberikan."""
    up=[e for e in es if end(e)>=now]; n=len(es); u=len(up); t=T[l]
    near=up[0] if up else None
    free,low=_prices(c,up or es)
    cats=_catlist(c,l,es)
    if l=="id":
        where=f"di {scope}" if kind!="bulan" else "di Indonesia"
        head=(f"Ada {n} event {where} pada {when}" if when else f"Ada {u} event mendatang {where}")+(f" ({u} masih akan datang)" if when and u<n else "")+(f": {cats}." if cats else ".")
        if kind=="bulan":
            cc={}
            for e in es:
                k=(e.get("city") or "").strip()
                if k: cc[k]=cc.get(k,0)+1
            top=[x for x in sorted(cc.items(),key=lambda x:(-x[1],x[0]))[:3] if x[1]>=2]
            if top: head+=" Kota dengan event terbanyak: "+", ".join(f"{k} ({v})" for k,v in top)+"."
        s2=f" Terdekat: {title_of(l,near)} pada {_when(c,l,near)}." if near else ""
        s3=(f" {len(free)} di antaranya gratis." if free else "")+(f" Harga tiket terendah yang tercantum: {_rp(c.price_num(low['price_label']))} ({title_of(l,low)})." if low else "")
    else:
        where=f"in {scope}" if kind!="bulan" else "in Indonesia"
        head=(f"There are {n} events {where} in {when}" if when else f"There are {u} upcoming events {where}")+(f" ({u} still to come)" if when and u<n else "")+(f": {cats}." if cats else ".")
        if kind=="bulan":
            cc={}
            for e in es:
                k=(e.get("city") or "").strip()
                if k: cc[k]=cc.get(k,0)+1
            top=[x for x in sorted(cc.items(),key=lambda x:(-x[1],x[0]))[:3] if x[1]>=2]
            if top: head+=" Cities with the most events: "+", ".join(f"{k} ({v})" for k,v in top)+"."
        s2=f" Next up: {title_of(l,near)} on {_when(c,l,near)}." if near else ""
        s3=(f" {len(free)} of them are free." if free else "")+(f" Lowest listed ticket price: {_rp(c.price_num(low['price_label']))} ({title_of(l,low)})." if low else "")
    intro=(head+s2+s3).strip()
    # tanya-jawab: hanya fakta yang sudah dihitung di atas
    shown=[title_of(l,e) for e in (up or es)[:5]]
    qa=[]
    if l=="id":
        sc=scope if kind!="bulan" else "Indonesia"
        qa.append((f"Event apa saja di {sc}"+(f" pada {when}" if when else "")+"?", ("; ".join(shown)+(f" dan {len(up or es)-5} lainnya" if len(up or es)>5 else "")+"." if shown else t["none"])))
        if near: qa.append((f"Kapan event terdekat di {sc}?",f"{title_of(l,near)}, {_when(c,l,near)}"+(f", {_where(near)}" if _where(near) else "")+"."))
        if low: qa.append((f"Berapa harga tiket termurah di {sc}"+(f" pada {when}" if when else "")+"?",f"Yang termurah tercantum {_rp(c.price_num(low['price_label']))} untuk {title_of(l,low)}. Harga bisa berubah, cek kanal resmi penyelenggara."))
    else:
        sc=scope if kind!="bulan" else "Indonesia"
        qa.append((f"Which events are in {sc}"+(f" in {when}" if when else "")+"?", ("; ".join(shown)+(f" and {len(up or es)-5} more" if len(up or es)>5 else "")+"." if shown else t["none"])))
        if near: qa.append((f"When is the next event in {sc}?",f"{title_of(l,near)}, {_when(c,l,near)}"+(f", {_where(near)}" if _where(near) else "")+"."))
        if low: qa.append((f"What is the cheapest ticket in {sc}"+(f" in {when}" if when else "")+"?",f"The cheapest listed is {_rp(c.price_num(low['price_label']))} for {title_of(l,low)}. Prices can change; check the organizer's official channel."))
    return intro,qa,near

# ---------- HTML ----------
CSS=("body{font:16px/1.6 Inter,system-ui,sans-serif;margin:0;background:#f6f7f6;color:#14201b}main{max-width:720px;margin:0 auto;padding:20px 16px 48px}"
     "h1{font-size:1.6rem;line-height:1.25;margin:16px 0 8px}h2{font-size:1.15rem;margin:28px 0 6px}h3{font-size:1rem;margin:16px 0 0;color:#0E5A46}h3+p{margin:2px 0 0}"
     ".b{display:inline-block;background:#0E5A46;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none;font-weight:600;margin:4px 6px 4px 0}"
     "small{color:#5b6a63}em{font-style:normal;color:#5c4400;background:#fff3cd;border-radius:6px;padding:0 6px;font-size:.8rem}"
     ".l{list-style:none;padding:0;margin:6px 0}.l li{display:flex;gap:12px;padding:10px 0;border-bottom:1px solid rgba(20,32,27,.1)}.l img{width:64px;height:64px;object-fit:cover;border-radius:10px;flex:none;background:#e3e8e5}.l div{min-width:0}"
     ".chips{margin:6px 0}.chips a{display:inline-block;margin:0 6px 8px 0;padding:6px 12px;border:1px solid rgba(14,90,70,.35);border-radius:999px}"
     "main a:not(.b){color:#0E5A46;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:rgba(14,90,70,.35)}main a:not(.b):visited{color:#0E5A46}main .chips a{text-decoration:none}"
     "")

def _thumb(c,e,up):
    pu=e.get("poster_url") or ""
    if not pu: return ""
    if not re.match(r"https?://",pu):
        if not os.path.exists(os.path.join(c.root,pu.lstrip("/"))): return ""
        pu=up+pu.lstrip("/")
    return f'<img src="{c.esc(pu)}" alt="" width="64" height="64" loading="lazy">'

def _li(c,l,e,now,pre,up,badge=True):
    t=T[l]; past=badge and end(e)<now
    meta=" · ".join(x for x in (c.cat[l].get(e.get("category"),""),_when(c,l,e),_where(e),e.get("price_label") or "") if x)
    return (f'<li>{_thumb(c,e,up)}<div><a href="{pre}e/{c.esc(e["slug"])}">{c.esc(title_of(l,e))}</a>'
            +(f' <em>{t["end"]}</em>' if past else "")+f'<br><small>{c.esc(meta)}</small></div></li>')

def _by_month(c,l,es,now,pre,up):
    out=[];cur=None;buf=[]
    for e in es:
        k=e["event_date"][:7]
        if k!=cur:
            if buf: out.append(f'<h3>{ym_label(l,cur)}</h3><ul class="l">'+"".join(buf)+"</ul>")
            cur=k;buf=[]
        buf.append(_li(c,l,e,now,pre,up))
    if buf: out.append(f'<h3>{ym_label(l,cur)}</h3><ul class="l">'+"".join(buf)+"</ul>")
    return "".join(out)

def _chips(items): return '<p class="chips">'+"".join(f'<a href="{h}">{_h.escape(x)}</a>' for x,h in items)+"</p>"

def _page(c,l,url,alts,title,desc,h1,crumbs,body,jsonld,depth,fg=None):
    B=c.base; up="../"*depth; o="en" if l=="id" else "id"
    img=f"{B}/assets/og-image{'' if l=='id' else '-en'}.png"
    home="../" if depth==2 else "./"
    nav=" › ".join([f'<a href="{home}">GoWithDME</a>']+[f'<a href="{h}">{c.esc(n)}</a>' for n,h in crumbs])
    return (f'<!DOCTYPE html>\n<html lang="{l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n'
            f'<title>{c.esc(title)} | GoWithDME</title><meta name="description" content="{c.esc(desc)}">\n'
            f'<link rel="canonical" href="{url}">'+"".join(f'<link rel="alternate" hreflang="{k}" href="{v}">' for k,v in alts)+"\n"
            +seo.og_block(B,l,url,c.esc(title),c.esc(desc),img)+seo.ROBOTS_META+"\n"
            f'<meta name="theme-color" content="#0E5A46"><link rel="icon" href="{up}assets/favicon.svg" type="image/svg+xml">\n<style>{CSS}{fs.CSS}</style>\n'
            +seo.ldj({"@context":"https://schema.org","@graph":jsonld})+f'</head><body><main>\n<nav>{nav}</nav>\n<h1>{c.esc(h1)}</h1>\n{body}\n<p><small>{T[l]["note"]}</small></p>\n</main>\n'+fs.render(l,"../" if depth==2 else "",up,fg)+'</body></html>\n')

def _short(s,n=300):
    return s if len(s)<=n else s[:n].rsplit(" ",1)[0].rstrip(",;:")+"…"

def _graph(c,l,url,title,desc,crumbs,es,qa,now):
    B=c.base
    g=seo.webpage(B,l,"jelajah",url,title,desc,"CollectionPage",({"@id":url+"#list"} if es else None),crumbs)
    lst=list(es)
    if lst: g.append({"@type":"ItemList","@id":url+"#list","name":title,"numberOfItems":min(len(lst),MAX_LIST),"itemListOrder":"https://schema.org/ItemListOrderAscending",
              "itemListElement":[{"@type":"ListItem","position":i+1,"url":f"{B}/{l}/e/{e['slug']}","name":title_of(l,e)} for i,e in enumerate(lst[:MAX_LIST])]})
    if qa: g.append(seo.faq_node(url,qa))
    return g

def _fg(l,kind,key,P,pre):
    """Tautan kontekstual untuk footer (hanya yang nyambung dengan halaman). pre: awalan ke folder bahasa."""
    t=T[l]; K=P["kota"]; M=P["bulan"]; X=P["kombi"]; out=[]
    def kota(s): return (t["ev_city"].format(c=K[s]["name"]),f"{pre}kota/{s}")
    def bulan(k): return (t["all_m"].format(m=ym_label(l,k)),f"{pre}bulan/{k}")
    def kombi(s,k): return (f"{K[s]['name']}, {ym_label(l,k)}",f"{pre}kota/{s}-{k}")
    if kind=="kota":
        s=key; mk=sorted(k for (ss,k) in X if ss==s)
        out=[kota(s)]+[kombi(s,k) for k in mk[:3]]
        mb=[k for k in mk if k in M][:1]
        out+=[bulan(k) for k in mb]
    elif kind=="bulan":
        k=key; ck=sorted(((ss,len(v)) for (ss,kk),v in X.items() if kk==k),key=lambda x:(-x[1],x[0]))
        out=[bulan(k)]+[kombi(ss,k) for ss,_ in ck[:4]]
    elif kind=="kombi":
        s,k=key
        out=[kota(s)]+([bulan(k)] if k in M else [])
        out+=[kombi(s,kk) for (ss,kk) in sorted(X) if ss==s and kk!=k][:(3 if l=="id" else 2)]
        if l!="id": out+=[kombi(ss,k) for (ss,kk) in sorted(X) if kk==k and ss!=s][:2]  # ID: footer hanya yang nyambung dengan kota ini
    else:  # hub
        out=[bulan(k) for k in sorted(M)[:4]]+[kota(ss) for ss,_ in sorted(K.items(),key=lambda x:(-len(x[1]["up"]),x[0]))[:4]]
    if l=="id" and kind!="hub": out.append((t["hub_all"],f"{pre}jelajah"))  # tautan balik ke hub: tiap halaman SEO Indonesia punya jalur masuk dan keluar
    return out

def event_foot(P,l,e,rel,pre="../"):
    """Footer halaman event (/e/): (event terkait dengan kota sama didahulukan, tautan jelajah kota/bulan)."""
    t=T[l]; K=P["kota"]; s=slug((e.get("city") or "").strip()); k=e["event_date"][:7]
    same=[x for x,_ in rel if e.get("city") and x.get("city")==e.get("city")]
    rest=[x for x,_ in rel if x not in same]
    ev=[(title_of(l,x),x["slug"]) for x in (same+rest)[:4]]
    br=[]
    if s in K:
        br.append((t["ev_city"].format(c=K[s]["name"]),f"{pre}kota/{s}"))
        if (s,k) in P["kombi"]: br.append((f"{K[s]['name']}, {ym_label(l,k)}",f"{pre}kota/{s}-{k}"))
    if l=="id" and s in K:  # ID: bulan-bulan lain di kota yang sama (maks. 2) supaya footer tetap soal kota ini
        br+=[(f"{K[s]['name']}, {ym_label(l,kk)}",f"{pre}kota/{s}-{kk}") for (ss,kk) in sorted(P["kombi"]) if ss==s and kk!=k][:2]
    if k in P["bulan"]: br.append((t["all_m"].format(m=ym_label(l,k)),f"{pre}bulan/{k}"))
    if l=="id": br.append((t["hub_all"],f"{pre}jelajah"))
    return ev,br

def _faq_html(c,l,qa): return (f'<h2>{T[l]["faq"]}</h2>'+"".join(f"<h3>{c.esc(q)}</h3><p>{c.esc(a)}</p>" for q,a in qa)) if qa else ""

def render(c,l,P,kind,key,now):
    """Satu halaman. kind: kota | bulan | kombi | hub. Mengembalikan teks HTML."""
    B=c.base; t=T[l]; K=P["kota"]; M=P["bulan"]; X=P["kombi"]
    def alts(fn): return [("id",fn("id")),("en",fn("en")),("x-default",fn("id"))]
    hub_c=(t["hub"],f"../jelajah")
    if kind=="kota":
        s=key; ci=K[s]; name=ci["name"]; es=ci["up"]
        url=u_kota(B,l,s)
        if es: intro,qa,_=facts(c,l,es,now,"kota",name,"")
        else: intro,qa=t["none"],[]
        ttl=(f"Event & Konser di {name}: Jadwal & Tiket" if l=="id" else f"Events & Concerts in {name}: Schedule & Tickets")
        h1=(f"Event & konser di {name}" if l=="id" else f"Events & concerts in {name}")
        body=f'<p>{c.esc(intro)}</p><p><a class="b" href="../event-terdekat">{t["all"]}</a></p>'
        body+=(f'<h2>{t["upc"]}</h2>'+_by_month(c,l,es,now,"../","../../")) if es else f'<h2>{t["upc"]}</h2><p>{t["none"]}</p>'
        if ci["past"]: body+=f'<h2>{t["past"]}</h2><ul class="l">'+"".join(_li(c,l,e,now,"../","../../",False) for e in ci["past"])+"</ul>"
        mk=sorted(k for (ss,k) in X if ss==s)
        if mk: body+=f'<h2>{t["by_m"]}</h2>'+_chips([(f"{ym_label(l,k)} ({len(X[(s,k)])})",f"{s}-{k}") for k in mk])
        oc=sorted(((ss,v) for ss,v in K.items() if ss!=s),key=lambda x:(-len(x[1]["up"]),x[0]))[:12]
        if oc: body+=f'<h2>{t["c_other"]}</h2>'+_chips([(v["name"]+(f" ({len(v['up'])})" if v["up"] else ""),ss) for ss,v in oc])
        body+=_faq_html(c,l,qa)
        crumbs=[(t["hub"],f"{B}/{l}/jelajah")]
        return _page(c,l,url,alts(lambda x:u_kota(B,x,s)),ttl,_short(intro+" "+("Cek jadwal, harga, dan tiket di GoWithDME." if l=="id" else "Check schedule, prices, and tickets on GoWithDME.")),h1,[hub_c],body,_graph(c,l,url,ttl,intro,crumbs,es,qa,now),2,fg=_fg(l,"kota",s,P,"../"))
    if kind=="bulan":
        k=key; es=M[k]; ml=ym_label(l,k); url=u_bulan(B,l,k)
        intro,qa,_=facts(c,l,es,now,"bulan",t["indonesia"],ml)
        ttl=(f"Event & Konser {ml} di Indonesia: Jadwal & Tiket" if l=="id" else f"Events & Concerts in Indonesia, {ml}: Schedule & Tickets")
        h1=(f"Event & konser {ml}" if l=="id" else f"Events & concerts, {ml}")
        body=f'<p>{c.esc(intro)}</p><p><a class="b" href="../event-terdekat">{t["all"]}</a></p><h2>{ml}</h2><ul class="l">'+"".join(_li(c,l,e,now,"../","../../") for e in es)+"</ul>"
        ck=sorted(((ss,len(v)) for (ss,kk),v in X.items() if kk==k),key=lambda x:(-x[1],x[0]))
        if ck: body+=f'<h2>{t["by_c"]}</h2>'+_chips([(f"{K[ss]['name']} ({n})",f"../kota/{ss}-{k}") for ss,n in ck])
        om=sorted(kk for kk in M if kk!=k)
        if om: body+=f'<h2>{t["m_other"]}</h2>'+_chips([(f"{ym_label(l,kk)} ({len(M[kk])})",kk) for kk in om])
        body+=_faq_html(c,l,qa)
        crumbs=[(t["hub"],f"{B}/{l}/jelajah")]
        return _page(c,l,url,alts(lambda x:u_bulan(B,x,k)),ttl,_short(intro+" "+("Cek jadwal, harga, dan tiket di GoWithDME." if l=="id" else "Check schedule, prices, and tickets on GoWithDME.")),h1,[hub_c],body,_graph(c,l,url,ttl,intro,crumbs,es,qa,now),2,fg=_fg(l,"bulan",k,P,"../"))
    if kind=="kombi":
        s,k=key; es=X[key]; name=K[s]["name"]; ml=ym_label(l,k); url=u_kombi(B,l,s,k)
        intro,qa,_=facts(c,l,es,now,"kota",name,ml)
        ttl=(f"Event & Konser di {name} {ml}: Jadwal & Tiket" if l=="id" else f"Events & Concerts in {name}, {ml}: Schedule & Tickets")
        h1=(f"Event & konser di {name}, {ml}" if l=="id" else f"Events & concerts in {name}, {ml}")
        body=f'<p>{c.esc(intro)}</p><p><a class="b" href="../event-terdekat">{t["all"]}</a></p><h2>{ml}</h2><ul class="l">'+"".join(_li(c,l,e,now,"../","../../") for e in es)+"</ul>"
        more=[(t["ev_city"].format(c=name),s)]
        if k in M: more.append((t["all_m"].format(m=ml),f"../bulan/{k}"))
        more+=[(f"{name}, {ym_label(l,kk)}",f"{s}-{kk}") for (ss,kk) in sorted(X) if ss==s and kk!=k]
        more+=[(f"{K[ss]['name']}, {ml}",f"{ss}-{k}") for (ss,kk) in sorted(X) if kk==k and ss!=s]
        body+=f'<h2>{t["browse"].rstrip(":")}</h2>'+_chips(more)+_faq_html(c,l,qa)
        crumbs=[(t["hub"],f"{B}/{l}/jelajah"),(name,u_kota(B,l,s))]
        return _page(c,l,url,alts(lambda x:u_kombi(B,x,s,k)),ttl,_short(intro+" "+("Cek jadwal, harga, dan tiket di GoWithDME." if l=="id" else "Check schedule, prices, and tickets on GoWithDME.")),h1,[hub_c,(name,f"{s}")],body,_graph(c,l,url,ttl,intro,crumbs,es,qa,now),2,fg=_fg(l,"kombi",(s,k),P,"../"))
    # hub
    url=u_hub(B,l)
    ttl=("Jelajah Event & Konser per Kota dan Bulan" if l=="id" else "Browse Events & Concerts by City and Month")
    intro=(f"Telusuri event, konser, festival, dan pameran di Indonesia menurut kota atau bulan. Setiap halaman memuat jadwal, lokasi, dan harga yang tercatat di GoWithDME." if l=="id"
           else "Browse events, concerts, festivals, and exhibitions in Indonesia by city or month. Each page lists the schedule, venue, and prices recorded on GoWithDME.")
    body=f'<p>{c.esc(intro)}</p><p><a class="b" href="event">{t["all"]}</a></p>'
    if M: body+=f'<h2>{t["by_m"]}</h2>'+_chips([(f"{ym_label(l,k)} ({len(v)})",f"bulan/{k}") for k,v in sorted(M.items())])
    if K: body+=f'<h2>{t["by_c"]}</h2>'+_chips([(f"{v['name']} ({len(v['up'])})",f"kota/{ss}") for ss,v in sorted(K.items(),key=lambda x:(-len(x[1]["up"]),x[0]))])
    if X: body+=f'<h2>{t["browse"].rstrip(":")}</h2>'+_chips([(f"{K[ss]['name']}, {ym_label(l,k)}",f"kota/{ss}-{k}") for (ss,k),v in sorted(X.items(),key=lambda x:(-len(x[1]),x[0]))])
    if l=="id" and P.get("arsip"):  # arsip singkat event yang baru berlalu: daftar tautan ringan (tanpa gambar)
        body+='<h2>Arsip event yang baru berlalu</h2><ul class="l">'+"".join(f'<li><div><a href="e/{c.esc(e["slug"])}">{c.esc(title_of(l,e))}</a> <em>{t["end"]}</em><br><small>{c.esc(" · ".join(x for x in (_when(c,l,e),_where(e)) if x))}</small></div></li>' for e in P["arsip"])+"</ul>"
    crumbs=[]
    g=seo.webpage(B,l,"jelajah",url,ttl,intro,"CollectionPage",None,crumbs)
    return _page(c,l,url,alts(lambda x:u_hub(B,x)),ttl,intro,ttl,[],body,g,1,fg=_fg(l,"hub",None,P,""))

def event_links(P,l,e,B=""):
    """Tautan dari halaman event (ada di <bahasa>/e/): (remah roti kota, paragraf jelajah). Kosong bila kota tidak punya halaman."""
    t=T[l]; K=P["kota"]; s=slug((e.get("city") or "").strip()); crumb=""; items=[]
    if s in K:
        crumb=f' › <a href="../kota/{s}">{_h.escape(K[s]["name"])}</a>'
        items.append((t["ev_city"].format(c=K[s]["name"]),f"../kota/{s}"))
        k=e["event_date"][:7]
        if (s,k) in P["kombi"]: items.append((f"{K[s]['name']}, {ym_label(l,k)}",f"../kota/{s}-{k}"))
    k=e["event_date"][:7]
    if k in P["bulan"]: items.append((t["all_m"].format(m=ym_label(l,k)),f"../bulan/{k}"))
    if not items: return crumb,""
    return crumb,f'<p class="jl"><b>{t["browse"]}</b> '+" · ".join(f'<a href="{h}">{_h.escape(x)}</a>' for x,h in items)+"</p>"

def tulis(root,P,c,langs=("id","en")):
    """Tulis semua halaman dan hapus yang sudah tidak perlu. Mengembalikan baris <url> untuk sitemap.xml."""
    now=P["now"]; B=c.base; rows=[]
    def lm(es):
        d=[(e.get("created_at") or "")[:10] for e in es]; d=[x for x in d if x]
        return max(d) if d else now
    jobs=[("hub",None,[],"jelajah.html",lambda l:u_hub(B,l))]
    for s_ in sorted(P["kota"]):
        jobs.append(("kota",s_,P["kota"][s_]["all"],f"kota/{s_}.html",lambda l,s_=s_:u_kota(B,l,s_)))
    for k in sorted(P["bulan"]):
        jobs.append(("bulan",k,P["bulan"][k],f"bulan/{k}.html",lambda l,k=k:u_bulan(B,l,k)))
    for key in sorted(P["kombi"]):
        jobs.append(("kombi",key,P["kombi"][key],f"kota/{key[0]}-{key[1]}.html",lambda l,key=key:u_kombi(B,l,key[0],key[1])))
    for l in langs:   # bersihkan halaman lama (kota/bulan yang tidak lagi memenuhi ambang)
        for d in ("kota","bulan"):
            p=os.path.join(root,l,d); os.makedirs(p,exist_ok=True)
            for f in os.listdir(p):
                if f.endswith(".html"): os.remove(os.path.join(p,f))
    for kind,key,es,rel,urlfn in jobs:
        for l in langs: open(os.path.join(root,l,rel),"w",encoding="utf-8").write(render(c,l,P,kind,key,now))
        alt="".join(f'<xhtml:link rel="alternate" hreflang="{x}" href="{urlfn(x)}"/>' for x in langs)
        for l in langs: rows.append(f"<url><loc>{urlfn(l)}</loc><lastmod>{lm(es)}</lastmod>{alt}</url>")
    return rows
