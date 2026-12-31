# Bangun situs dua bahasa: src/*.html + tools/strings.py  ->  id/*.html, en/*.html, js/i18n.js, dan pengalih bahasa di root.
# Jalankan: python3 tools/build.py
import os,re,json,sys,time
sys.path.insert(0,os.path.dirname(__file__))
from strings import S,J,PROV_EN
import strings_dev  # teks halaman /developers
import gen_og, gen_og_psm  # kartu pratinjau /og/<slug>.jpg untuk og:image
import seo  # data terstruktur (JSON-LD), robots, OG: dipakai di bagian "lapisan SEO" di bawah
import gen_dsk  # css/dsk.css dan css/dsk-b.css (mode "situs desktop" di HP) dibuat dari css lain
ROOT=os.path.join(os.path.dirname(__file__),"..")
# Alamat situs untuk canonical, hreflang, dan sitemap. Default: domain utama gowithdme.com.
# Untuk alamat lain (mis. uji coba):  GWM_SITE=https://alamat-lain python3 tools/build.py
BASE=os.environ.get("GWM_SITE","https://gowithdme.com").rstrip("/")
VER=os.environ.get("GWM_VER") or time.strftime("%Y%m%d%H%M")  # GWM_VER tetap -> build ulang tidak mengubah file (dipakai workflow)
# ---- pemilik situs + tautan sosial (tampil di Hak Cipta dan Tentang; juga jadi data "founder" untuk Google) ----
# Tambah akun lain dengan satu baris: ("Instagram","https://instagram.com/akunmu"),
OWNER_NAME="Kalfin Agus Setiawan"
OWNER_SOCIAL=[("GitHub","https://github.com/calvfinka"),("Instagram @Calvf1nka","https://instagram.com/calvf1nka"),("X @Calvf1nka","https://x.com/calvf1nka")]
_ol={"id":"Sosial media","en":"Social"}
S["owner_links"]=tuple((f'<p>{_ol[x]}: '+" · ".join(f'<a href="{u}" rel="me noopener" target="_blank"><svg class="bi" aria-hidden="true" style="width:1.1em;height:1.1em;fill:currentColor;vertical-align:-.2em;margin-right:.3em"><use href="#br-{n.split()[0].lower()}"/></svg>{n}</a>' for n,u in OWNER_SOCIAL)+"</p>") for x in ("id","en"))
LANGS=["id","en"]; IDX={"id":0,"en":1}
PAGES=["index","event","gunung","alat","alat-packing","alat-patungan","alat-waktu","alat-logistik","alat-suhu","alat-ransel","login","privacy","terms","copyright","about","ajukan","komunitas","teman","profil","bantuan","pesan","tiket","sitemap",
       "masuk","event-terdekat","paling-sering-manggung","konser-festival","naik-gunung","pasang-event","developers"]
# 6 halaman utama (sitelinks). event-terdekat/konser-festival/naik-gunung dibangun dari src/event.html dan src/gunung.html dengan judul, deskripsi, dan mode sendiri.
ALIAS={"event-terdekat":("event",{"ev_title":"t_et","ev_desc":"d_et","ev_h":"et_h","ev_p":"et_p"},'window.IB_MODE="all";window.IB_KEEPH1=1'),
       "konser-festival":("event",{"ev_title":"t_kf","ev_desc":"d_kf","ev_h":"kf_h","ev_p":"kf_p"},'window.IB_MODE="all";window.IB_KAT="musik";window.IB_KEEPH1=1'),
       "naik-gunung":("gunung",{"gn_title":"t_ng","gn_desc":"d_ng"},None)}
CANON={"event":"event-terdekat","gunung":"naik-gunung"}  # halaman lama tetap jalan, tetapi canonical/hreflang/sitemap menunjuk ke alamat baru
MAIN7=["index","masuk","event-terdekat","paling-sering-manggung","konser-festival","naik-gunung","pasang-event"]  # isi sitemap.xml
# halaman /statistik hanya ada bila data/statistik.json berstatus aktif (sakelar 'publik' di Supabase); selain itu tidak dibangun dan file lamanya dihapus
try: STAT_ON=bool(json.load(open(ROOT+"/data/statistik.json",encoding="utf-8")).get("aktif"))
except Exception: STAT_ON=False
if STAT_ON: PAGES.append("statistik")
else:
    for _f in ("id/statistik.html","en/statistik.html","statistik.html"):
        if os.path.exists(f"{ROOT}/{_f}"): os.remove(f"{ROOT}/{_f}")
STAT_LINK='<a href="statistik"><span class="gwc"><svg class="gi k7" aria-hidden="true"><use href="#gw-statistik"/></svg></span>{{nv_stats}}</a>'
NOINDEX=("login","ajukan","profil","pesan","tiket","developers")  # halaman formulir: tidak diindeks, tanpa hreflang, tidak masuk sitemap
APP=("index","event","gunung","event-terdekat","konser-festival","naik-gunung")  # halaman dengan sidebar, pencarian, jam, dan cuaca
def path(p): return "" if p=="index" else p
def cpath(p): return path(CANON.get(p,p))
def inc(h):
    # sisipkan potongan bersama: {{>nama}} -> src/_nama.html (boleh bersarang)
    while re.search(r"\{\{>(\w+)\}\}",h):
        h=re.sub(r"\{\{>(\w+)\}\}",lambda m:open(f"{ROOT}/src/_{m.group(1)}.html",encoding="utf-8").read(),h)
    return h
# ---- js/i18n.js ----
dic={l:{k:v[IDX[l]] for k,v in J.items()} for l in LANGS}
js='''/* Dibuat oleh tools/build.py dari tools/strings.py. Jangan edit tangan. */
(function(){
var L=document.documentElement.lang==="en"?"en":"id";
var D=%s,PROV=%s;
window.IB_LANG=L;
window.IB_T=function(k,a){var s=D[L][k];if(s==null)s=D.id[k];if(s==null)return k;
  return a?s.replace(/\\{(\\w+)\\}/g,function(m,x){return a[x]!=null?a[x]:m}):s};
window.IB_PROV=function(p){return L==="en"&&PROV[p]||p};
try{localStorage.setItem("ib_lang",L)}catch(e){}
[].forEach.call(document.querySelectorAll("a.lang"),function(a){
  a.href+=location.search;
  a.addEventListener("click",function(){try{localStorage.setItem("ib_lang",a.dataset.sw)}catch(e){}});
});
})();
''' % (json.dumps(dic,ensure_ascii=False),json.dumps(PROV_EN,ensure_ascii=False))
open(ROOT+"/js/i18n.js","w",encoding="utf-8").write(js)
# ---- js/search-index.js: indeks statis untuk pencarian (halaman, kategori, FAQ). Dua bahasa dicari sekaligus. ----
def plain(t): return re.sub(r"\s+"," ",re.sub(r"<[^>]+>","",t).replace("&amp;","&").replace("&nbsp;"," ")).strip()
# (kunci, tujuan, kunci judul di J, jenis, kata kunci tambahan ID+EN)
FAQN=max(int(k[2:-2]) for k in S if re.fullmatch(r"fq\d+_q",k))   # jumlah FAQ otomatis dari strings.py
SX_PAGES=[
 ("home","./","sx_p_home","page","beranda home utama awal sedang berlangsung live"),
 ("events","event-terdekat","sx_p_events","page","semua event acara kalender daftar all events calendar"),
 ("psm","paling-sering-manggung","n6_psm","page","artis penyanyi band paling sering manggung ranking performers most frequent"),
 ("kf","konser-festival","n6_kf","page","konser festival musik terbaru concerts festivals latest"),
 ("hike","naik-gunung","sx_p_mtn","page","naik gunung pendakian hiking open trip checklist packing patungan kalkulator"),
 ("tools","alat","alt_h","page","alat bantu pendakian hiking tools gunung kalkulator"),
 ("t_pack","alat-packing","nv_pack","page","checklist packing perlengkapan daftar barang bawaan naik gunung packing list"),
 ("t_split","alat-patungan","nv_split","page","patungan bagi biaya kalkulator open trip split cost iuran"),
 ("t_time","alat-waktu","nv_t_time","page","estimasi waktu pendakian durasi naismith jam naik turun hike time"),
 ("t_supply","alat-logistik","nv_t_supply","page","air makanan gas logistik kebutuhan minum kalori tabung water food gas"),
 ("t_temp","alat-suhu","nv_t_temp","page","suhu puncak dingin angin wind chill temperatur gunung hipotermia temperature"),
 ("t_load","alat-ransel","nv_t_load","page","berat ransel carrier beban kg persen pack weight"),
 ("invite","teman","sx_p_invite","page","ajakan barengan teman bareng cari teman meet up invite buddy gabung join"),
 ("comm","komunitas","sx_p_comm","page","komunitas forum diskusi grup whatsapp telegram discord community"),
 ("submit","ajukan","sx_p_submit","page","ajukan pengajuan tambah event buat open trip poster submit create host"),
 ("help","bantuan","sx_p_help","page","bantuan faq tanya jawab pertanyaan help support"),
 ("contact","bantuan#kontak","sx_p_contact","page","kontak hubungi email whatsapp wa laporan lapor contact report"),
 ("terms","terms","sx_p_terms","page","syarat ketentuan aturan terms conditions rules"),
 ("privacy","privacy","sx_p_privacy","page","privasi kebijakan data pribadi pdp lokasi privacy policy personal data"),
 ("copyright","copyright","sx_p_copyright","page","hak cipta copyright ownership dme studio dmca takedown"),
 ("about","about","sx_p_about","page","tentang about dme studio pemilik owner gwm"),
 ("login","login","sx_p_login","page","masuk login daftar register sign up akun google password lupa"),
 ("profile","profil","sx_p_profile","page","profil profile akun edit nama panggilan nickname kota bio foto pengunjung"),
 ("ticket","tiket","sx_p_tiket","page","pindah tiket transfer ticket surat kuasa pengalihan tiket konser ktp nik ganti nama pemilik letter of attorney"),
 ("msgs","pesan","sx_p_msgs","page","pesan chat dm inbox voice note gambar kirim pesan message messages"),
 ("saved","event?kat=tersimpan","sx_p_saved","cat","tersimpan favorit simpan saved bookmark"),
 ("done","event?kat=selesai","sx_p_done","cat","selesai lewat arsip riwayat ended past archive"),
 ("concert","event?kat=konser","sx_p_concert","cat","konser musik festival gig live concert music"),
 ("expo","event?kat=pameran","sx_p_expo","cat","pameran expo exhibition seni art"),
 ("hiking","gunung","sx_p_hike","cat","naik gunung pendakian trekking camping hiking mountain open trip"),
 ("deals","./#deals","nv_deals","page","deals mitra partner afiliasi tiket sewa gear outdoor shuttle promo"),
 ("promo","./#promo","nv_promo","page","pasang iklan promosi sponsor banner sorotan kota monetisasi event"),
]
if STAT_ON: SX_PAGES.append(("stats","statistik","sx_p_stats","page","statistik ranking kota artis penyelenggara promotor konser stats ranking cities artists organizers"))
sx={"pages":[{"k":k,"h":h,"t":[J[tk][0],J[tk][1]],"type":ty,"kw":kw} for k,h,tk,ty,kw in SX_PAGES],
    "faq":[{"n":n,"q":[plain(S[f"fq{n}_q"][0]),plain(S[f"fq{n}_q"][1])],"a":[plain(S[f"fq{n}_a"][0]),plain(S[f"fq{n}_a"][1])]} for n in range(1,FAQN+1)]}
sx["prov"]=PROV_EN
open(ROOT+"/js/search-index.js","w",encoding="utf-8").write("/* Dibuat oleh tools/build.py dari tools/strings.py. Jangan edit tangan. */\nwindow.IB_SX="+json.dumps(sx,ensure_ascii=False)+";\n")
# ---- halaman per bahasa ----
for l in LANGS:
    o="en" if l=="id" else "id"
    os.makedirs(f"{ROOT}/{l}",exist_ok=True)
    for p in PAGES:
        _src,_map,_mode=ALIAS.get(p,(p,{},None))
        h=open(f"{ROOT}/src/{_src}.html",encoding="utf-8").read()
        for _a,_b in _map.items(): h=h.replace("{{"+_a+"}}","{{"+_b+"}}")
        if _mode:
            _om=re.search(r'window\.IB_MODE="\w+"',h).group(0); h=h.replace(_om,_mode,1)
        h=inc(h)
        h=h.replace("{{search}}",inc("{{>search}}"))
        h=h.replace("{{stat_link}}",STAT_LINK if STAT_ON else "")
        h=h.replace("{{pgshare}}",'<button class="mm-share" id="pgShare" type="button"><span class="gwc"><svg class="gi k4" aria-hidden="true"><use href="#gw-bagikan"/></svg></span>{{sh_aria}}</button>' if p in APP else "")
        if p in("privacy","terms","copyright","about"): h=h.replace("{{body}}",open(f"{ROOT}/src/{p}.{l}.body.html",encoding="utf-8").read())
        sw=f'<a class="lang" href="../{o}/{path(p)}" data-sw="{o}" hreflang="{o}" lang="{o}" aria-label="{S["lang_label"][IDX[l]]}">{o.upper()}</a>'
        hl="" if p in NOINDEX else (f'<link rel="canonical" href="{BASE}/{l}/{cpath(p)}">'
            +"".join(f'<link rel="alternate" hreflang="{x}" href="{BASE}/{x}/{cpath(p)}">' for x in LANGS)
            +f'<link rel="alternate" hreflang="x-default" href="{BASE}/id/{cpath(p)}">')
        h=h.replace("{{lang}}",l).replace("{{switch}}",sw).replace("{{hreflang}}",hl).replace("{{og_img}}",f"{BASE}/assets/og-image{'' if l=='id' else '-en'}.png?v=2")
        h=re.sub(r"\{\{(\w+)\}\}",lambda m:S[m.group(1)][IDX[l]],h)
        assert "{{" not in h,(l,p)
        need=[x for x in ("i18n","config","word-filter","portal-core","monetize-core","next-core","lineup-core","events-src","regions","geo-core","blogtab-core","gunung-data","search-index","search","navauth","naver","portal-pro","track","push-core","push-native","push-sync","saved-sync-core","saved-sync") if f"../js/{x}.js" not in h]
        h=h.replace("</body>","".join(f'<script src="../js/{x}.js"></script>' for x in need)+"\n</body>",1)
        h=h.replace("</body>",'<script src="../js/pwa-ui/shell.js"></script>\n</body>',1)  # tampilan aplikasi (PWA)
        h=re.sub(r'(\.\./(?:js|css)/(?:pwa-ui/)?[\w.-]+\.(?:js|css))"',r'\1?v='+VER+'"',h)
        open(f"{ROOT}/{l}/{p}.html","w",encoding="utf-8").write(h)
# ---- pengalih di root (tautan lama /event, /gunung, /login tetap jalan) ----
# Pengalih memakai JavaScript, padahal perayap pratinjau (WhatsApp, Telegram, X, Facebook) dan sebagian bot TIDAK menjalankan JS.
# Karena itu pengalih ikut memuat judul, deskripsi, dan tag OG/Twitter yang disalin dari halaman tujuannya (versi Indonesia),
# sehingga tautan polos "gowithdme.com" tampil dengan gambar dan judul. Halaman formulir (NOINDEX) tetap polos + noindex.
def _head_meta(p):
    s=open(f"{ROOT}/id/{p}.html",encoding="utf-8").read().split("</head>")[0]  # hanya <head>: <title> di dalam sprite SVG (_icons) bukan judul halaman
    tags=re.findall(r'<title>.*?</title>|<meta name="description"[^>]*>|<meta property="og:[^>]*>|<meta name="twitter:[^>]*>',s,re.S)
    desc=re.search(r'<meta name="description" content="([^"]*)"',s)
    return "".join(tags),(desc.group(1) if desc else "")
STUB_CSS=("*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f6f8f7;color:#0d1110;"
 "font:16px/1.6 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased}"
 "main{max-width:440px;text-align:center}img{border-radius:14px;box-shadow:0 8px 24px rgba(14,90,70,.25)}"
 "h1{margin:20px 0 10px;font-size:22px;line-height:1.3;font-weight:700;letter-spacing:-.01em}"
 "p{margin:0 0 28px;color:#4b5a55;font-size:15px}nav{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}"
 "a{padding:12px 22px;border-radius:12px;border:1px solid #0e5a46;color:#0e5a46;text-decoration:none;font-weight:600;font-size:15px}"
 "a.pri{background:#0e5a46;color:#fff}a:focus-visible{outline:3px solid #34d399;outline-offset:2px}"
 "")
for p in PAGES:
    t=path(p)
    if p in NOINDEX: meta,desc,robots,canon="<title>GoWithDME</title>","",'<meta name="robots" content="noindex,follow">',""
    else:
        meta,desc=_head_meta(p)
        if "<title>" not in meta: meta="<title>GoWithDME</title>"+meta
        robots,canon="",f'<link rel="canonical" href="{BASE}/id/{cpath(p)}">'  # sinyal ke mesin pencari: yang diindeks adalah halaman /id/, tautan masuk ke akar ikut terhitung
        if 'property="og:site_name"' not in meta: meta+='<meta property="og:site_name" content="GoWithDME"><meta property="og:type" content="website">'
    ttl=re.search(r"<title>(.*?)</title>",meta,re.S); ttl=(ttl.group(1) if ttl else "GoWithDME")
    body=(f'<main><img src="assets/favicon.svg" width="56" height="56" alt="GoWithDME"><h1>{ttl}</h1>'+(f"<p>{desc}</p>" if desc else "")+
          f'<nav><a class="pri" href="id/{t}">Bahasa Indonesia</a><a href="en/{t}">English</a></nav></main>')
    h=f'''<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0E5A46">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="assets/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
{meta}{robots}{canon}
<link rel="alternate" hreflang="id" href="{BASE}/id/{cpath(p)}"><link rel="alternate" hreflang="en" href="{BASE}/en/{cpath(p)}"><link rel="alternate" hreflang="x-default" href="{BASE}/id/{cpath(p)}">
<style>{STUB_CSS}</style>
<script>(function(){{var l;try{{l=localStorage.getItem("ib_lang")}}catch(e){{}}
if(l!=="id"&&l!=="en")l=/^id/i.test(navigator.language||"")?"id":"en";
location.replace(l+"/{t}"+location.search+location.hash)}})()</script></head>
<body>{body}</body></html>
'''
    open(f"{ROOT}/{p}.html","w",encoding="utf-8").write(h)
# ---- halaman statis per event (data/events.json dari tools/gen_events.py): Event JSON-LD + teks yang bisa dibaca bot ----
import html as _h
from urllib.parse import quote
import guide
from datetime import date as _date
EV=[]
if os.path.exists(ROOT+"/data/events.json"):
    EV=[e for e in json.load(open(ROOT+"/data/events.json",encoding="utf-8")) if e.get("slug") and e.get("title") and e.get("event_date")]
CAT={"id":{"konser":"Konser","lari":"Lari","pameran":"Pameran","naikgunung":"Naik Gunung","festival":"Festival","komedi":"Komedi","seminar":"Seminar & Konferensi","meetup":"Meetup","lainnya":"Lainnya"},"en":{"konser":"Concert","lari":"Running","pameran":"Exhibition","naikgunung":"Hiking","festival":"Festival","komedi":"Comedy","seminar":"Seminars & Conferences","meetup":"Meetup","lainnya":"Other"}}
TX={"id":{"open":"Buka di GoWithDME","tix":"Beli tiket / info resmi","all":"Semua event","when":"Tanggal","where":"Lokasi","price":"Harga","lineup":"Pengisi acara","note":"Cek ulang jadwal dan harga di kanal resmi penyelenggara sebelum membeli tiket."},
    "en":{"open":"Open in GoWithDME","tix":"Tickets / official info","all":"All events","when":"Date","where":"Location","price":"Price","lineup":"Line-up","note":"Please re-check schedule and price on the organizer's official channel before buying tickets."}}
MON={"id":["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],"en":["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]}
TX["id"].update({"ended":"Event ini sudah selesai digelar pada","related":"Event mendatang yang mungkin kamu suka","next":"Edisi berikutnya belum diumumkan di GoWithDME. Pantau halaman ini atau cek event serupa di bawah.","qwhen":"Kapan {t} digelar?","qwhere":"Di mana {t} digelar?","qprice":"Berapa harga tiket {t}?","awhen":"{t} digelar pada {d}.","awhere":"Lokasinya di {w}.","aprice":"Harga tiket: {p}.","faq":"Pertanyaan umum"})
TX["en"].update({"ended":"This event already took place on","related":"Upcoming events you may like","next":"The next edition has not been announced on GoWithDME yet. Check back here or browse similar events below.","qwhen":"When is {t}?","qwhere":"Where is {t} held?","qprice":"How much are {t} tickets?","awhen":"{t} takes place on {d}.","awhere":"The venue is {w}.","aprice":"Ticket price: {p}.","faq":"FAQ"})
DAYS={"id":["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"],"en":["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]}
from datetime import datetime as _dtm, timezone as _tzm, timedelta as _tdm
_NOW=os.environ.get("GWM_TODAY") or (_dtm.now(_tzm.utc)+_tdm(hours=7)).date().isoformat()  # WIB (UTC+7): build di server UTC tidak boleh salah hari antara 00:00-07:00 WIB
def fday(l,d):
    y,m,dd=map(int,d[:10].split("-")); return DAYS[l][_date(y,m,dd).weekday()]+", "+fdate(l,d)
def fdate(l,d):
    y,m,dd=map(int,d[:10].split("-")); return f"{dd} {MON[l][m-1]} {y}"
def fdate_short(l,sd,ed,title):
    # tanggal ringkas untuk judul SEO: tahun dibuang bila sudah ada di judul (hindari "Jakarta 2026 5 Des 2026"); rentang 2 hari ditulis "5–6 Des"
    y1,m1,d1=map(int,sd[:10].split("-")); y2,m2,d2=map(int,ed[:10].split("-"))
    if (y1,m1,d1)==(y2,m2,d2): s=f"{d1} {MON[l][m1-1]}"
    elif y1!=y2: return f"{d1} {MON[l][m1-1]} {y1} – {d2} {MON[l][m2-1]} {y2}"
    elif (y1,m1)==(y2,m2): s=f"{d1}–{d2} {MON[l][m1-1]}"
    else: s=f"{d1} {MON[l][m1-1]} – {d2} {MON[l][m2-1]}"
    return s if str(y1) in title else f"{s} {y1}"
def seo_title(l,e,title):
    # dipakai semua halaman event: judul + (kota bila belum ada di judul) + kata kunci + tanggal ringkas
    city=(e.get("city") or "").strip(); sd=e["event_date"][:10]; ed=(e.get("end_date") or sd)[:10]
    head=title+(" "+city if city and city.lower() not in title.lower() else "")
    if e.get("category") in ("konser","festival"):
        bydays=len(lineup_by_day(e.get("lineup") or ""))>=2   # lineup tertulis per hari -> janjikan "per hari" di judul
        tail=(("Lineup Per Hari & Harga Tiket" if bydays else "Lineup & Harga Tiket") if l=="id" else ("Lineup by Day & Ticket Prices" if bydays else "Lineup & Ticket Prices"))
    else: tail="Info & Tiket" if l=="id" else "Info & Tickets"
    return f"{head}: {tail} ({fdate_short(l,sd,ed,title)})"
from harga import price_num  # satu pembaca harga (k/rb/juta, rentang) untuk JSON-LD event dan halaman jelajah

# Deskripsi di database kadang masih berbunyi "Harga tiket belum diumumkan" padahal kolom price_label sudah terisi harga.
# Akibatnya meta description di Google (dan JSON-LD) bertentangan dengan isi halaman. Fungsi ini membuang HANYA bagian harga
# yang bertentangan itu; kalimat lain, spasi, dan baris baru deskripsi tidak diubah. Bila harga memang belum ada, deskripsi dibiarkan.
_UNK=r"(?:belum\s+(?:diumumkan|tercatat|dikonfirmasi|dicek|ada)|menyusul|segera diumumkan|not\s+(?:yet\s+)?(?:been\s+)?(?:announced|confirmed|listed)|(?:has|have)\s+not\s+been\s+announced|tba|tbc|to be announced|coming soon)"
def _harga_ada(lb):
    if not lb or re.search(r"menyusul|belum|tba|tbc|segera|soon|\binfo\b",lb,re.I): return False
    return bool(re.search(r"\d|gratis|free",lb,re.I))
def bersih_harga(desc,lb):
    if not desc or not _harga_ada(lb): return desc
    parts=re.split(r"(?<=[.!?])\s+",desc.strip()); out=[]
    for x in parts:
        if re.search(r"termasuk|included|excluding|plus",x,re.I) or not re.search(r"\b(harga|prices?|pricing)\b",x,re.I) or not re.search(_UNK,x,re.I):
            out.append(x); continue
        core=x.rstrip(".!? ")
        if re.fullmatch(r"(?:harga|prices?|ticket prices?)(?:\s+(?:tiket|masuk|resmi|ticket|general|presale))*(?:\s+(?:di\s+sumber|at the source))?\s+"+_UNK+r"(?:\s+(?:di\s+sumber|at the source|pengumuman resmi(?: penyelenggara)?))?",core,re.I):
            continue  # kalimat yang hanya berisi "harga belum diumumkan" -> dibuang
        t=re.sub(r"\s+dan\s+harga(?:\s+tiket)?(?=\s)","",x,flags=re.I)
        t=re.sub(r"\bharga(?:\s+tiket)?\s+dan\s+","",t,flags=re.I)
        t=re.sub(r"\s+and\s+(?:ticket\s+)?prices?(?=\s)","",t,flags=re.I)
        t=re.sub(r"\b(?:ticket\s+)?prices?\s+and\s+","",t,flags=re.I)
        if t!=x and not re.search(r"\bharga\b|\bprices?\b",t,re.I):
            out.append(t[:1].upper()+t[1:])
        else: out.append(x)
    return desc if out==parts else " ".join(out)
# Meta description halaman event. Google biasanya hanya menampilkan ~155 karakter pertama, jadi bagian itu diisi hal yang
# paling menentukan klik: tanggal, lokasi (sekali saja), pengisi acara utama, dan harga. Isi deskripsi menyusul setelahnya,
# tanpa kalimat yang hanya mengulang tanggal/lokasi, dan dipotong di batas kalimat/kata (bukan di tengah kata).
_TGL=re.compile(r"\b\d{1,2}\s*(?:[\u2013-]\s*\d{1,2}\s*)?(?:jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)[a-z]*\b",re.I)
def _harga_frasa(l,e):
    lb=re.sub(r"\s+"," ",(e.get("price_label") or "")).strip()
    if not _harga_ada(lb): return ""
    if re.search(r"gratis|free",lb,re.I) and not re.search(r"rp",lb,re.I): return "Gratis." if l=="id" else "Free."
    musik=e.get("category") in ("konser","festival")
    if len(lb)>46: lb=lb[:46].rsplit(" ",1)[0].rstrip(" ,;·-")
    m=re.match(r"(?:mulai|muali)(?:\s+dari)?\s+(.*)",lb,re.I)
    if l=="id": return (("Tiket" if musik else "Harga")+(" mulai "+m.group(1) if m else " "+lb)+".")
    return (("Tickets" if musik else "Price")+(" from "+m.group(1) if m else ": "+lb)+".")
# Kalimat deskripsi yang hanya mengulang apa yang sudah ada di awal meta dibuang dari bagian sisa, supaya 155 karakter pertama di
# Google tidak berisi hal yang sama dua kali. Kalimat harga dibuang HANYA bila semua angka rupiahnya sudah tertulis di frasa harga awalan
# (hf); kalimat dengan angka lain (misalnya presale vs on the spot) tetap dipertahankan. Daftar line-up dibuang bila memuat >=2 nama
# yang sudah dipakai sebagai pengisi acara; kalimat lain tidak disentuh.
def _amt(t): return {re.sub(r"\D","",m) for m in re.findall(r"(?:rp\.?|idr)\s?(\d[\d.,]*)",t or "",re.I) if re.sub(r"\D","",m)}
def _redundan(x,low,hf):
    t=x.lower()
    if hf:
        a=_amt(x)
        if a and a<=_amt(hf): return True
    if len(low)>=2 and sum(1 for n in low if len(n)>=3 and n in t)>=2: return True
    if len(low)>=2 and re.match(r"(?:line-?up|lineup)\s*(?:tercatat\s*|terkonfirmasi\s*)?:",t): return True
    return False
def meta_desc(l,e,desc,where,sd,ed):
    dt=fday(l,sd) if sd==ed else fdate_short(l,sd,ed,"")
    ven0=(e.get("venue") or "").strip(); cty=(e.get("city") or "").strip()
    if ven0 and cty and cty.lower() in ven0.lower(): where=ven0  # "Jakarta (lokasi ...)" + kota "Jakarta" tidak ditulis dua kali
    parts=[dt+(" \u00b7 "+where if where else "")+"."]
    names=split_lineup(e["lineup"]) if e.get("lineup") else []
    pick=[];n=0
    for x in names:
        if len(pick)>=5 or n+len(x)>70: break
        pick.append(x); n+=len(x)+2
    if pick: parts.append(("Dengan " if l=="id" else "With ")+", ".join(pick)+".")
    hf=_harga_frasa(l,e)
    if hf: parts.append(hf)
    out=" ".join(parts)
    venue=(e.get("venue") or "").split(",")[0].strip().lower()
    rest=[]
    low=[n.lower() for n in names]
    for x in re.split(r"(?<=[.!?])\s+",re.sub(r"\s+"," ",desc or "").strip()):
        if not x or (len(venue)>=4 and venue in x.lower()) or _TGL.search(x): continue
        if _redundan(x,low,hf): continue
        rest.append(x)
    if not rest and len(out)<110:  # info minim: lebih baik mengulang lokasi daripada deskripsi nyaris kosong (tetap tanpa harga/line-up yang sudah ada di awalan)
        rest=[x for x in re.split(r"(?<=[.!?])\s+",re.sub(r"\s+"," ",desc or "").strip()) if x and not _redundan(x,low,hf)]
    room=300-len(out)-1
    if rest and room>=40:
        t=""
        for x in rest:
            if len(t)+len(x)+(1 if t else 0)>room: break
            t=(t+" "+x).strip()
        if not t:
            t=rest[0][:room].rsplit(" ",1)[0].rstrip(" ,;:-")+"\u2026"
        out+=" "+t
    return out[:300]
def esc(x): return _h.escape(str(x),quote=True)
def ldj(o): return '<script type="application/ld+json">'+json.dumps(o,ensure_ascii=False).replace("</","<\\/")+'</script>'

# ---- halaman artis: tiap nama di line-up jadi halaman sendiri (huruf besar/kecil, spasi, aksen, tanda baca diabaikan saat menggabungkan) ----
import unicodedata as _ud
TX["id"].update({"lineup_h":"Pengisi acara","a_title":"{a}: Jadwal Konser & Tiket","a_desc":"Jadwal konser dan festival {a}: {n} event di GoWithDME. {nx}","a_next":"Event terdekat: {t} pada {d}.","a_none":"Belum ada jadwal mendatang.","a_up":"Jadwal mendatang","a_past":"Event sebelumnya","a_qwhen":"Kapan {a} konser?","a_qnone":"Belum ada jadwal {a} yang akan datang di GoWithDME. Halaman ini diperbarui saat ada event baru.","a_all":"Semua artis","a_index_t":"Daftar Artis & Pengisi Acara","a_index_d":"Daftar artis dan pengisi acara konser dan festival di Indonesia beserta jadwalnya.","a_count":"{n} event","a_ended":"selesai"})
TX["en"].update({"lineup_h":"Line-up","a_title":"{a}: Concert Dates & Tickets","a_desc":"Concert and festival dates for {a}: {n} events on GoWithDME. {nx}","a_next":"Next show: {t} on {d}.","a_none":"No upcoming dates yet.","a_up":"Upcoming shows","a_past":"Past events","a_qwhen":"When is {a} playing next?","a_qnone":"There are no upcoming {a} dates on GoWithDME yet. This page is updated when new events are added.","a_all":"All artists","a_index_t":"Artists & Performers","a_index_d":"Artists and performers at concerts and festivals in Indonesia, with their dates.","a_count":"{n} events","a_ended":"ended"})
_PLACE=re.compile(r"menyusul|segera|soon|tba|tbc|tbd|lainnya|and more|to be announced|pengumuman|line-?up|musisi|guest star|masih banyak|^day\s*\d|^kategori\s|\b(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|january|february|march|june|july|august|october|december)\s+20\d\d",re.I)
def _akey(n): return re.sub(r"[^0-9a-z]+","",_ud.normalize("NFKD",n).encode("ascii","ignore").decode().lower() or n.lower()) or re.sub(r"\W+","",n.casefold())
def _aslug(n):
    a=_ud.normalize("NFKD",n).encode("ascii","ignore").decode().lower()
    return re.sub(r"[^0-9a-z]+","-",a).strip("-")
def rapikan_lineup(txt):
    # Sebagian baris tersimpan sebagai literal array Postgres {A,"B C"} (sama dengan js/lineup-core.js di repo utama); [1] / [1, 2] = sisa catatan kaki.
    s=(txt or "").strip()
    if len(s)>1 and s[0]=="{" and s[-1]=="}":
        xs=[""]; q=False; it=iter(s[1:-1])
        for c in it:
            if q and c=="\\": xs[-1]+=next(it,c)
            elif c=='"': q=not q
            elif c=="," and not q: xs.append("")
            else: xs[-1]+=c
        s=", ".join(x for x in (" ".join(v.split()) for v in xs) if x and x.upper()!="NULL")
    return re.sub(r"[ \t]*\[[ \t]*\d+(?:[ \t]*[,;][ \t]*\d+)*[ \t]*\]","",s)
def _kupas(x,buang):
    # buang tanda baca di tepi, KECUALI satu titik di depan huruf yang memang bagian nama (mis. .Feast)
    y=x.strip(buang); i=x.find(y)
    if y[:1].isalpha() and i>0 and x[i-1]=="." and (i==1 or x[i-2] in " \t\"'“”‘’"): y="."+y
    return y
def split_lineup(txt):
    txt=rapikan_lineup(txt)
    t=re.sub(r"\.\s*Day\s*\d+\s*\([^)]*\):\s*",", ",txt); t=re.sub(r"^\s*Day\s*\d+\s*\([^)]*\):\s*","",t)
    t=re.sub(r"\.\s+Dan masih.*$","",t,flags=re.I)
    out=[]
    for x in re.split(r"[,;\n•]",t):
        x=_kupas(re.sub(r"\([^)]*\)","",x)," .\t\"'“”‘’"); x=re.sub(r"^Day\s*\d+\s*:\s*","",x,flags=re.I); x=_kupas(re.sub(r"^(dan|and)\s+","",x,flags=re.I)," .\"'")
        if re.fullmatch(r"day\s*\d+",x,re.I): continue
        if len(x)<2 or len(x)>60 or _PLACE.search(x): continue
        out.append(x)
    return out
def lineup_by_day(txt):
    # "Day 1 (5 Des): A, B. Day 2 (6 Des): C, D. Dan masih ada ..." -> [(1,"5 Des",[A,B]),(2,"6 Des",[C,D])]; kosong bila tidak ditulis per hari
    txt=rapikan_lineup(txt); out=[]
    ms=list(re.finditer(r"Day\s*(\d+)\s*\(([^)]*)\)\s*:",txt,re.I))
    for i,m in enumerate(ms):
        seg=txt[m.end():(ms[i+1].start() if i+1<len(ms) else len(txt))]
        names=split_lineup(seg)
        if names: out.append((int(m.group(1)),m.group(2).strip(),names))
    return out
# Direktori Artis sudah pindah ke repo gowithdme-artis (artis.gowithdme.com). Di sini hanya tersisa logika nama -> slug
# (dipakai untuk menaut line-up di halaman event dan oleh guide.related). Bagian ini HARUS sama dengan tools/build.py di repo artis.
ARTIS_BASE=os.environ.get("GWM_ARTIS","https://artis.gowithdme.com").rstrip("/")
ARTIS_PENGALIH=True   # tulis halaman pengalih id/a dan en/a; ubah ke False beberapa bulan setelah pindah (folder itu dihapus saat build)
import artis_pengalih as AP
ARTISTS={}   # key -> {"names":Counter,"events":[e..],"slug":...}
import collections as _col
for _e in EV:
    if _e.get("lineup"): _e["lineup"]=rapikan_lineup(_e["lineup"])   # tampilan, FAQ, dan JSON-LD ikut bersih
    seen=set()
    for _n in split_lineup(_e.get("lineup") or ""):
        k=_akey(_n)
        if not k or k in seen: continue
        seen.add(k); a=ARTISTS.setdefault(k,{"names":_col.Counter(),"events":[]}); a["names"][_n]+=1; a["events"].append(_e)
_used=set()
for k,a in sorted(ARTISTS.items()):
    # nama tampilan = ejaan paling sering dipakai; seri: yang bukan huruf besar semua
    a["name"]=sorted(a["names"].items(),key=lambda kv:(-kv[1],kv[0].isupper(),kv[0]))[0][0]
    sl=_aslug(a["name"]) or k; base=sl; i=2
    while sl in _used: sl=f"{base}-{i}"; i+=1
    _used.add(sl); a["slug"]=sl
def lineup_html(l,e):
    parts=[]
    for n in split_lineup(e.get("lineup") or ""):
        a=ARTISTS.get(_akey(n)); parts.append(f'<a href="{ARTIS_BASE}/{l}/{esc(a["slug"])}">{esc(n)}</a>' if a else esc(n))
    return ", ".join(parts)
def lineup_days_html(l,e):
    # lineup per hari (hanya bila datanya memang ditulis per hari, minimal 2 hari); selain itu "" -> pakai lineup_html biasa
    days=lineup_by_day(e.get("lineup") or "")
    if len(days)<2: return ""
    lb="Hari" if l=="id" else "Day"; out=[]
    for n,dt,names in days:
        if l=="en":  # label tanggal ditulis dalam bahasa Indonesia di data (mis. "5 Des"); samakan dengan halaman Inggris
            for a,b in zip(MON["id"],MON["en"]): dt=re.sub(r"\b"+a+r"\b",b,dt)
        links=", ".join((f'<a href="{ARTIS_BASE}/{l}/{esc(ARTISTS[_akey(x)]["slug"])}">{esc(x)}</a>' if _akey(x) in ARTISTS else esc(x)) for x in names)
        out.append(f"<b>{lb} {n} ({esc(dt)}):</b> {links}")
    return "<br>".join(out)
def rundown_html(l,e):
    # kolom events.rundown: satu baris per slot "Hari | Jam | Acara" (diisi dari panel admin). Kosong/format rusak -> "" (bagian tidak tampil)
    rows=[]
    for ln in (e.get("rundown") or "").splitlines():
        p=[x.strip() for x in ln.split("|")]
        if len(p)>=3 and p[0] and p[1] and "|".join(p[2:]).strip(): rows.append((p[0],p[1],"|".join(p[2:]).strip()))
    if not rows: return ""
    days={}
    for d,j,a in rows: days.setdefault(d,[]).append((j,a))
    def hari(d):
        if l=="en":
            for x,y in zip(MON["id"],MON["en"]): d=re.sub(r"\b"+x+r"\b",y,d)
        return d
    h2="Rundown" ; note="Jadwal bisa berubah. Cek akun resmi penyelenggara untuk pembaruan." if l=="id" else "Schedule may change. Check the organizer's official account for updates."
    body="".join(f"<h3>{esc(hari(d))}</h3><ul>"+"".join(f"<li><b>{esc(j)}</b> {esc(a)}</li>" for j,a in xs)+"</ul>" for d,xs in days.items())
    return f"<h2>{h2}</h2>{body}<p><small>{note}</small></p>"
def en_ok(e):
    # Halaman /en/e/ hanya dianggap versi Inggris yang sah bila deskripsi Inggrisnya ada (judul boleh sama: nama acara).
    # Tanpa itu isinya teks Indonesia di bawah /en/, yang dibaca mesin pencari sebagai duplikat halaman /id/.
    return bool((e.get("description_en") or "").strip())
def ev_head_links(l,e,u):
    o="en" if l=="id" else "id"; sl=e["slug"]; idu=f"{BASE}/id/e/{sl}"
    if en_ok(e):
        return (f'<link rel="canonical" href="{u}"><link rel="alternate" hreflang="{l}" href="{u}"><link rel="alternate" hreflang="{o}" href="{BASE}/{o}/e/{sl}">'
                f'<link rel="alternate" hreflang="x-default" href="{idu}">')
    if l=="en":   # belum diterjemahkan: arahkan ke versi Indonesia, jangan diindeks, tanpa hreflang
        return f'<meta name="robots" content="noindex,follow"><link rel="canonical" href="{idu}">'
    return f'<link rel="canonical" href="{u}"><link rel="alternate" hreflang="id" href="{u}"><link rel="alternate" hreflang="x-default" href="{u}">'
def ev_page(l,e):
    o="en" if l=="id" else "id"
    title=(e.get("title_en") if l=="en" and e.get("title_en") else e["title"])
    desc=(e.get("description_en") if l=="en" and e.get("description_en") else e.get("description")) or title
    desc=bersih_harga(desc,e.get("price_label")) or title
    sd=e["event_date"][:10]; ed=(e.get("end_date") or sd)[:10]
    t=TX[l]; cat=CAT[l].get(e.get("category"),e.get("category") or "")
    past=ed<_NOW
    stitle=seo_title(l,e,title)
    where=", ".join(x for x in (e.get("venue"),e.get("city")) if x and not (x==e.get("city") and (e.get("venue") or "").strip().lower().endswith(x.strip().lower())))
    u=f"{BASE}/{l}/e/{e['slug']}"
    pu=e.get("poster_url") or ""
    # poster lokal: harus ada filenya, dan dari id/e/ atau en/e/ alamatnya naik dua tingkat ke akar situs
    if pu and not re.match(r"https?://",pu) and not os.path.exists(f"{ROOT}/{pu.lstrip('/')}"): pu=""
    pimg=pu if (not pu or re.match(r"https?://",pu)) else "../../"+pu.lstrip("/")
    exs=[x for x in (e.get("extra_posters") or []) if isinstance(x,str) and x.startswith("https://")]  # poster tambahan (Hari 2, dst)
    img=pu or f"{BASE}/assets/og-image{'' if l=='id' else '-en'}.png?v=2"
    if not re.match(r"https?://",img): img=BASE+"/"+img.lstrip("/")  # og:image dan JSON-LD wajib URL absolut
    ogimg=f"{BASE}/og/{e['slug']}.jpg" if e['slug'] in OG_OK else f"{BASE}/assets/og-image{'' if l=='id' else '-en'}.png?v=2"  # pratinjau medsos: kartu 1200x630 di domain sendiri
    ogd=(fday(l,sd)+(' – '+fdate(l,ed) if ed!=sd else '')+(' · '+where if where else '')+'. '+desc)[:200]
    ogm=(f'<meta property="og:type" content="website"><meta property="og:site_name" content="GoWithDME"><meta property="og:locale" content="{"id_ID" if l=="id" else "en_US"}">'
         f'<meta property="og:url" content="{u}"><meta property="og:title" content="{esc(stitle)}"><meta property="og:description" content="{esc(ogd)}">'
         f'<meta property="og:image" content="{esc(ogimg)}"><meta property="og:image:secure_url" content="{esc(ogimg)}"><meta property="og:image:type" content="image/{"jpeg" if e["slug"] in OG_OK else "png"}">'
         f'<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="{esc(title)}">'
         f'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{esc(stitle)}"><meta name="twitter:description" content="{esc(ogd[:200])}">'
         f'<meta name="twitter:image" content="{esc(ogimg)}"><meta name="twitter:image:alt" content="{esc(title)}">')
    ld={"@context":"https://schema.org","@type":"Event","name":title,"startDate":sd,"endDate":ed,"description":desc,
        "eventStatus":"https://schema.org/EventScheduled","eventAttendanceMode":"https://schema.org/OfflineEventAttendanceMode",
        "image":[img]+exs,"url":u,"inLanguage":l,
        "location":{"@type":"Place","name":e.get("venue") or e.get("city") or "Indonesia","address":{"@type":"PostalAddress","addressLocality":e.get("city") or "","addressCountry":"ID"}}}
    if e.get("lineup"):
        _pf=split_lineup(e["lineup"])  # nama bersih: tanpa "Day 1 (5 Des):" dan tanpa "Dan masih ada musisi lainnya"
        if _pf: ld["performer"]=[{"@type":"PerformingGroup","name":x} for x in _pf]
    pn=price_num(e.get("price_label"))
    if pn is not None and e.get("ticket_url"):
        ld["offers"]={"@type":"Offer","url":e["ticket_url"],"priceCurrency":"IDR","price":pn}
        if not past: ld["offers"]["availability"]="https://schema.org/InStock"  # event lampau: jangan mengaku masih tersedia
    # organizer: hanya dari data asli (kolom organizer); tidak menebak, supaya tidak menyesatkan
    og=(e.get("organizer") or "").strip()
    if og: ld["organizer"]={"@type":"Organization","name":og}
    if og and "performer" not in ld and e.get("category") in ("pameran","lari","naikgunung"): ld["performer"]={"@type":"Organization","name":og}  # performer cadangan: acara tanpa penampil memakai penyelenggara
    rows=[(t["when"],fdate(l,sd)+(" – "+fdate(l,ed) if ed!=sd else "")),(t["where"],where),(t["price"],e.get("price_label")),(t["lineup"],e.get("lineup"))]
    dl="".join(f"<dt>{esc(k)}</dt><dd>{(lineup_days_html(l,e) or lineup_html(l,e) or esc(v)) if k==t['lineup'] else esc(v)}</dd>" for k,v in rows if v)
    btn=f'<a class="b" rel="nofollow" href="../event-terdekat?e={esc(e["slug"])}">{t["open"]}</a>'+(f' <a class="b l" href="{esc(e["ticket_url"])}" rel="noopener nofollow" target="_blank">{t["tix"]}</a>' if e.get("ticket_url") and not past else "")
    when_txt=fday(l,sd)+(" – "+fdate(l,ed) if ed!=sd else "")
    banner=f'<p class="end"><b>{t["ended"]} {esc(when_txt)}.</b> {t["next"]}</p>' if past else ""
    G=guide.T[l]
    qa=guide.faq(l,e,title,when_txt,where,past)
    faq=f'<h2>{t["faq"]}</h2>'+"".join(f"<h3>{esc(q)}</h3><p>{esc(a)}</p>" for q,a in qa)
    faqld={"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in qa]}
    crumb={"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":i+1,"name":n,"item":u2} for i,(n,u2) in enumerate(((seo.CRUMB[l],f"{BASE}/{l}/"),(t["all"],f"{BASE}/{l}/event"),(title,u)))]}
    rp="".join(f"<p>{esc(x)}</p>" for x in guide.route(l,e,where))
    routeh=(f'<h2>{G["route"]}</h2>{rp}<p><a class="b l" href="{esc(guide.maps_dir(e))}" rel="noopener nofollow" target="_blank">{G["maps"]}</a></p>') if (e.get("venue") or e.get("city")) else ""
    tipsh="" if past else f'<h2>{G["tips"]}</h2><ul>'+"".join(f"<li>{esc(x)}</li>" for x in guide.tips(l,e))+"</ul>"
    rel=guide.related(l,e,EV,_NOW,split_lineup,_akey)
    relh=(f'<h2>{G["related"]}</h2><ul>'+"".join(f'<li><a href="{esc(x["slug"])}">{esc(x["title"])}</a> <small>{esc(fdate(l,x["event_date"]))}{(" · "+esc(x["city"])) if x.get("city") else ""} · {esc(" · ".join(why))}</small></li>' for x,why in rel)+f'</ul><p><a href="../event-terdekat">{G["rel_more"]}</a></p>') if rel else f'<h2>{G["related"]}</h2><p>{G["rel_none"]}</p><p><a href="../event">{G["rel_more"]}</a></p>'
    _jc,_jl_p=_jl.event_links(JP,l,e)
    # RSVP + bagikan: bilah sticky sebagai anak terakhir <main>, jadi tidak pernah menutupi footer
    su=quote(u,safe=""); st_=quote(title+" "+u,safe="")
    off=past or e.get("dibatalkan")
    rsvp=('<div class="rsvp-bar"'+("" if off else f' data-id="{esc(e["id"])}" data-slug="{esc(e["slug"])}"')+'>'
      +("" if off else '<p class="rsvp-count" aria-live="polite"></p><p class="rsvp-msg" role="alert" hidden></p>')
      +'<div class="rsvp-row">'+("" if off else f'<button type="button" class="rsvp-btn" aria-pressed="false">{"Aku mau datang" if l=="id" else "I want to go"}</button>')
      +f'<a class="rsvp-sh" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text={st_}">WhatsApp</a>'
      +f'<a class="rsvp-sh" target="_blank" rel="noopener noreferrer" href="https://www.threads.com/intent/post?text={st_}">Threads</a></div></div>')
    js="" if off else (f'<script defer src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>'
      f'<script defer src="../../js/config.js?v={VER}"></script><script defer src="../../js/supa.js?v={VER}"></script><script defer src="../../js/rsvp.js?v={VER}"></script>')
    return f"""<!DOCTYPE html>
<html lang="{l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="stylesheet" href="../../css/rsvp.css?v={VER}">{js}
<title>{esc(stitle)} | GoWithDME</title><meta name="description" content="{esc(meta_desc(l,e,desc,where,sd,ed))}">
{ev_head_links(l,e,u)}
{ogm}
<meta name="theme-color" content="#0E5A46"><link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml">
<style>body{{font:16px/1.6 Inter,system-ui,sans-serif;margin:0;background:#f6f7f6;color:#14201b}}main{{max-width:720px;margin:0 auto;padding:20px 16px 48px}}img{{max-width:100%;border-radius:14px;display:block}}h1{{font-size:1.6rem;line-height:1.25;margin:16px 0 4px}}.c{{color:#0E5A46;font-weight:600;font-size:.9rem}}dl{{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:16px 0}}dt{{font-weight:600}}dd{{margin:0}}.b{{display:inline-block;background:#0E5A46;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none;font-weight:600;margin:4px 6px 4px 0}}.b.l{{background:#fff;color:#0E5A46;border:1px solid #0E5A46}}small{{color:#5b6a63}}.end{{background:#fff3cd;color:#5c4400;padding:10px 14px;border-radius:10px}}h2{{font-size:1.15rem;margin:28px 0 6px}}h3{{font-size:1rem;margin:14px 0 0}}h3+p{{margin:2px 0 0}}main a:not(.b){{color:#0E5A46;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:rgba(14,90,70,.35)}}main a:not(.b):visited{{color:#0E5A46}}main a:not(.b):hover{{text-decoration-color:currentColor}}{_fs.CSS}</style>
{ldj(ld)}{ldj(faqld)}{ldj(crumb)}</head><body><main>
<nav><a href="../">GoWithDME</a> › <a href="../event-terdekat">{t["all"]}</a>{_jc}</nav>
{f'<img src="{esc(pimg)}" alt="{esc(title)}" loading="eager">' if pimg else ""}{''.join(f'<img src="{esc(x)}" alt="{esc(title)}" loading="lazy">' for x in exs)}
<div class="c">{esc(cat)}{(" · "+esc(e["genre"])) if e.get("genre") else ""}</div>
<h1>{esc(title)}</h1>{banner}<dl>{dl}</dl><p>{esc(desc)}</p><p>{btn}</p>{rundown_html(l,e)}{routeh}{tipsh}{faq}{relh}{_jl_p}<p><small>{t["note"]}</small></p>
{rsvp}
</main>
{_fs_event(l,e,rel)}</body></html>
"""
def _og_meta(e):
    sd=e["event_date"][:10]; ed=(e.get("end_date") or sd)[:10]
    return fdate("id",sd)+(" – "+fdate("id",ed) if ed!=sd else "")+((" · "+e["city"]) if e.get("city") else "")
_OG_BATAS=(_date.fromisoformat(_NOW)-_tdm(days=61)).isoformat()  # event berakhir > ~2 bulan: kartu og/ tidak dibuat lagi (halaman tetap, pakai gambar bawaan)
OG_OK=gen_og.build([e for e in EV if (e.get("end_date") or e["event_date"])[:10]>=_OG_BATAS],ROOT,_og_meta)
gen_og_psm.build(ARTISTS,ROOT,_NOW)  # OG khusus Paling Sering Manggung, ikut data minggu ini
import jelajah as _jl
import foot_seo as _fs  # footer ringkas halaman SEO (/e, /kota, /bulan, /jelajah)
def _fs_event(l,e,rel):
    # footer halaman /e/: event terkait (kota sama dulu) + tautan jelajah kota/bulan; tanpa grup kosong
    ev,br=_jl.event_foot(JP,l,e,rel)
    return _fs.render(l,"../","../../",ev,_fs.G[l]["rel"],[(_jl.T[l]["browse"].rstrip(":"),br)] if br else None)
JP=_jl.plan(EV,_NOW)  # halaman kota/bulan yang memenuhi ambang; dipakai tautan di halaman event dan sitemap
EVURLS=[]
for l in LANGS:
    os.makedirs(f"{ROOT}/{l}/e",exist_ok=True)
    for f in os.listdir(f"{ROOT}/{l}/e"): os.remove(f"{ROOT}/{l}/e/{f}")
    for e in EV: open(f"{ROOT}/{l}/e/{e['slug']}.html","w",encoding="utf-8").write(ev_page(l,e))
    AP.tulis(ROOT,l,ARTISTS,ARTIS_BASE,ARTIS_PENGALIH)  # halaman lama /<bahasa>/a/... -> pengalih ke artis.gowithdme.com
# ---- Peta Situs HTML (/<bahasa>/sitemap): event mendatang per bulan, diisi ke penanda <!--SM_EVENTS--> di halaman hasil build ----
# sitemap.xml tetap dibuat untuk mesin pencari; halaman ini untuk pengunjung (tautan "Sitemap" di footer).
import jelajah as _jl
SM_T={"id":{"none":"Belum ada event mendatang.","n":"event"},"en":{"none":"No upcoming events yet.","n":"events"}}
def sm_range(l,e):
    # tanggal event; event berhari-hari ditulis sebagai rentang (mis. "21 Nov – 6 Des 2026", "5–6 Des 2026")
    sd=e["event_date"][:10]; ed=(e.get("end_date") or sd)[:10]
    if ed<=sd: return fdate(l,sd)
    y1,m1,d1=map(int,sd.split("-")); y2,m2,d2=map(int,ed.split("-"))
    if (y1,m1)==(y2,m2): return f"{d1}–{d2} {MON[l][m1-1]} {y1}"
    if y1==y2: return f"{d1} {MON[l][m1-1]} – {d2} {MON[l][m2-1]} {y1}"
    return f"{fdate(l,sd)} – {fdate(l,ed)}"
def sitemap_events(l):
    up=sorted([e for e in EV if (e.get("end_date") or e["event_date"])[:10]>=_NOW],key=lambda e:(e["event_date"][:10],e["title"]))
    if not up: return f"<p>{SM_T[l]['none']}</p>"
    groups={}
    for e in up: groups.setdefault(max(e["event_date"][:7],_NOW[:7]),[]).append(e)  # event yang sedang berjalan masuk bulan ini
    out=[]
    for i,k in enumerate(sorted(groups)):
        es=groups[k]
        li="".join(f'<li><a href="e/{esc(e["slug"])}">{esc(e.get("title_en") if l=="en" and e.get("title_en") else e["title"])}</a>'
                   f'<small>{esc(sm_range(l,e))}{(" · "+esc(e["city"])) if e.get("city") else ""}</small></li>' for e in es)
        out.append(f'<details{" open" if i==0 else ""}><summary>{esc(_jl.ym_label(l,k))} ({len(es)} {SM_T[l]["n"]})</summary><ul>{li}</ul></details>')
    return "".join(out)
for l in LANGS:
    _f=f"{ROOT}/{l}/sitemap.html"; _h_=open(_f,encoding="utf-8").read()
    assert "<!--SM_EVENTS-->" in _h_
    open(_f,"w",encoding="utf-8").write(_h_.replace("<!--SM_EVENTS-->",sitemap_events(l),1))
# ---- Paling Sering Manggung: peringkat artis menurut jumlah event di data (penanda <!--PSM_LIST-->) ----
def psm_html(l):
    rk=sorted(ARTISTS.values(),key=lambda a:(-len(a["events"]),a["name"].lower()))[:50]
    if not rk: return f"<p>{S['psm_none'][IDX[l]]}</p>"
    out=[]
    for a in rk:
        nx=sorted([e for e in a["events"] if (e.get("end_date") or e["event_date"])[:10]>=_NOW],key=lambda e:e["event_date"])
        extra=(f' · {S["psm_next"][IDX[l]]}: {esc(fdate(l,nx[0]["event_date"]))}' if nx else "")
        out.append(f'<li data-n="{len(a["events"])}"><a href="{ARTIS_BASE}/{l}/{esc(a["slug"])}">{esc(a["name"])}</a> <small>{len(a["events"])} {S["psm_n"][IDX[l]]}{extra}</small></li>')
    return '<ol id="psmList">'+"".join(out)+"</ol>"
def psm_top_txt(l,n=3):
    rk=sorted(ARTISTS.values(),key=lambda a:(-len(a["events"]),a["name"].lower()))[:n]
    return ", ".join(a["name"] for a in rk)
for l in LANGS:
    _f=f"{ROOT}/{l}/paling-sering-manggung.html"; _s=open(_f,encoding="utf-8").read(); assert "<!--PSM_LIST-->" in _s
    _s=_s.replace("<!--PSM_LIST-->",psm_html(l),1).replace("@@PSM_TOP@@",esc(psm_top_txt(l)))
    for _k in ("psm_sh_tx","psm_sh_native","psm_sh_copy","psm_sh_copied","psm_sh_img","psm_sh_imgok","psm_sh_card_t","psm_sh_card_u"):
        _s=_s.replace("@@"+_k+"@@",esc(S[_k][IDX[l]]))
    open(_f,"w",encoding="utf-8").write(_s)
# ---- Tentang: tulisan terbaru dari blog (data/posts.json) ke penanda <!--AU_POSTS--> ----
_AP=[]
if os.path.exists(ROOT+"/data/posts.json"):
    _AP=sorted([x for x in json.load(open(ROOT+"/data/posts.json",encoding="utf-8")) if x.get("slug") and x.get("category") and x.get("title")],key=lambda x:x.get("published_at") or "",reverse=True)[:3]
for l in LANGS:
    _f=f"{ROOT}/{l}/about.html"; _s=open(_f,encoding="utf-8").read(); assert "<!--AU_POSTS-->" in _s
    _li="".join(f'<a class="au-post" href="https://blog.gowithdme.com/{esc(x["category"])}/{esc(x["slug"])}"><small>{esc(fdate(l,(x.get("published_at") or _NOW)[:10]))} · {esc(x["category"].replace("-"," ").title())}</small><b>{esc(x["title"])}</b></a>' for x in _AP)
    open(_f,"w",encoding="utf-8").write(_s.replace("<!--AU_POSTS-->",_li,1))
# ---- lapisan SEO (tools/seo.py): JSON-LD + meta robots + OG untuk halaman publik (NOINDEX tetap polos) ----
# Dijalankan setelah EV dimuat, karena ItemList event mendatang butuh daftar event. Membaca file yang baru ditulis loop halaman di atas.
SEO_EMAIL="halo@gowithdme.com"; SEO_SAME=["https://instagram.com/gowithdme"]
UPCOMING=sorted([e for e in EV if (e.get("end_date") or e["event_date"])[:10]>=_NOW],key=lambda e:e["event_date"])
for l in LANGS:
    for p in PAGES:
        if p in NOINDEX: continue
        f=f"{ROOT}/{l}/{p}.html"; h=open(f,encoding="utf-8").read()
        tm=re.search(r"<title>(.*?)</title>",h,re.S); dm=re.search(r'<meta name="description" content="([^"]*)"',h)
        title=_h.unescape(tm.group(1)) if tm else "GoWithDME"; desc=_h.unescape(dm.group(1)) if dm else ""
        pu=f"{BASE}/{l}/{cpath(p)}"; g=[]
        if p in ("index","about","copyright"): g+=seo.entity(BASE,l,OWNER_NAME,OWNER_SOCIAL,SEO_EMAIL,SEO_SAME)
        main=None
        if p=="bantuan":
            g.append(seo.faq_node(pu,[(plain(S[f"fq{n}_q"][IDX[l]]),plain(S[f"fq{n}_a"][IDX[l]])) for n in range(1,FAQN+1)])); main={"@id":pu+"#faq"}
        g=seo.webpage(BASE,l,p,pu,title,desc,"AboutPage" if p=="about" else "WebPage",main,[(S["alt_h"][IDX[l]],f"{BASE}/{l}/alat")] if p.startswith("alat-") else ())+g
        if p=="paling-sering-manggung":
            _rk=sorted(ARTISTS.values(),key=lambda a:(-len(a["events"]),a["name"].lower()))[:20]
            g.append({"@type":"ItemList","@id":pu+"#ranking","name":title,"numberOfItems":len(_rk),"itemListOrder":"https://schema.org/ItemListOrderDescending",
                      "itemListElement":[{"@type":"ListItem","position":i+1,"name":a["name"],"url":f"{ARTIS_BASE}/{l}/{a['slug']}"} for i,a in enumerate(_rk)]})
            main={"@id":pu+"#ranking"}
        if p=="event": g.append(seo.event_itemlist(BASE,l,pu,UPCOMING,lambda e:(e.get("title_en") if l=="en" and e.get("title_en") else e["title"])))
        blk=seo.ldj({"@context":"https://schema.org","@graph":g})+seo.ROBOTS_META
        _img=f"{BASE}/assets/og-image{'' if l=='id' else '-en'}.png?v=2"
        if p=="paling-sering-manggung": _img=f"{BASE}/assets/og-paling-sering-manggung{'' if l=='id' else '-en'}.jpg?v={_NOW}"  # kartu khusus halaman ini, versi = tanggal build agar cache sosmed ikut segar
        if 'property="og:title"' not in h: blk+=seo.og_block(BASE,l,pu,title,desc,_img)
        assert "</head>" in h,(l,p)
        open(f,"w",encoding="utf-8").write(h.replace("</head>",blk+"</head>",1))
# ---- halaman template pindah ke subdomain: pengalih supaya tautan lama tidak 404 (301 asli diatur di Cloudflare) ----
for _f,_to in (("template.html","https://template.gowithdme.com/"),("id/template.html","https://template.gowithdme.com/"),("en/template.html","https://template.gowithdme.com/en/")):
    open(f"{ROOT}/{_f}","w",encoding="utf-8").write('<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
      f'<title>Template pindah | GoWithDME</title><link rel="canonical" href="{_to}"><script>location.replace("{_to}"+location.search+location.hash)</script>'
      f'<meta http-equiv="refresh" content="0; url={_to}"></head><body><p>Halaman template sudah pindah ke <a href="{_to}">{_to}</a>.</p></body></html>\n')
# ---- sitemap.xml dan robots.txt (ikut BASE, jadi tidak perlu diedit tangan saat pindah domain) ----
from urllib.parse import urlparse
pub=[p for p in PAGES if p not in NOINDEX and p not in CANON]  # halaman lama (event, gunung) = duplikat canonical, tidak masuk sitemap
def url(l,p): return f"{BASE}/{l}/{path(p)}"
rows=[]
for l in LANGS:
    for p in pub:
        alt="".join(f'<xhtml:link rel="alternate" hreflang="{x}" href="{url(x,p)}"/>' for x in LANGS)
        rows.append(f"<url><loc>{url(l,p)}</loc>"+"@@LM@@"+f"{alt}</url>")
# ---- blog: sudah pindah ke repo sendiri (blog.gowithdme.com). Di sini data/posts.json hanya dipakai untuk lastmod halaman inti
#      dan cadangan tab "Panduan & Komunitas" di beranda; halaman blog/ di repo ini tinggal pengalih (lihat blog/*.html). ----
POSTS=json.load(open(ROOT+"/data/posts.json",encoding="utf-8")) if os.path.exists(ROOT+"/data/posts.json") else []
_TODAY=_date.today().isoformat()
_OLD=(_date.today()-__import__("datetime").timedelta(days=30)).isoformat()  # event yang berakhir >30 hari lalu: halaman tetap ada, tapi keluar dari sitemap
for e in EV:
    if (e.get("end_date") or e["event_date"])[:10]<_OLD: continue
    _L=LANGS if en_ok(e) else ["id"]   # event tanpa deskripsi Inggris: hanya versi /id/ masuk sitemap
    alt="".join(f'<xhtml:link rel="alternate" hreflang="{x}" href="{BASE}/{x}/e/{e["slug"]}"/>' for x in _L)
    for l in _L: rows.append(f"<url><loc>{BASE}/{l}/e/{e['slug']}</loc><lastmod>{(e.get('created_at') or e['event_date'])[:10]}</lastmod>{alt}</url>")
# lastmod halaman inti = tanggal konten terbaru yang benar-benar ada (event ditambahkan atau tulisan blog), bukan tanggal build
rows+=_jl.tulis(ROOT,JP,_jl.Ctx(ROOT,BASE,esc,fdate,CAT,price_num))  # hub /jelajah, /kota/*, /bulan/*, kombinasi; masing-masing ber-hreflang
_dates=[(e.get("created_at") or "")[:10] for e in EV]+[(x.get("updated_at") or x.get("published_at") or "")[:10] for x in POSTS]
_dates=[x for x in _dates if x]
_LMTAG=f"<lastmod>{max(_dates)}</lastmod>" if _dates else ""
_SMX='<?xml version="1.0" encoding="UTF-8"?>\n<?xml-stylesheet type="text/css" href="sitemap.css"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'
# sitemap-semua.xml = daftar lengkap (halaman, event, kota, bulan); sitemap.xml = HANYA homepage + 6 halaman utama, prioritas tertinggi
open(ROOT+"/sitemap-semua.xml","w",encoding="utf-8").write(_SMX+"".join(rows).replace("@@LM@@",_LMTAG)+"</urlset>\n")
_m7=[]
for p in MAIN7:
    _alt="".join(f'<xhtml:link rel="alternate" hreflang="{x}" href="{url(x,p)}"/>' for x in LANGS)
    for l in LANGS: _m7.append(f"<url><loc>{url(l,p)}</loc>{_LMTAG}<changefreq>daily</changefreq><priority>1.0</priority>{_alt}</url>")
open(ROOT+"/sitemap.xml","w",encoding="utf-8").write(_SMX+"".join(_m7)+"</urlset>\n")
# ---- sitemap-id.xml: HANYA halaman Indonesia (/id/...): inti, jelajah, kota, bulan, detail event. Tanpa /en/ dan tanpa halaman noindex (pesan, login, dst.) ----
_SMH='<?xml version="1.0" encoding="UTF-8"?>\n<?xml-stylesheet type="text/css" href="sitemap.css"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
_idrows=[re.sub(r"<xhtml:link [^>]*/>","",r.replace("@@LM@@",_LMTAG)) for r in rows if r.startswith(f"<url><loc>{BASE}/id/")]
open(ROOT+"/sitemap-id.xml","w",encoding="utf-8").write(_SMH+"".join(_idrows)+"</urlset>\n")
pre=urlparse(BASE).path.rstrip("/")
open(ROOT+"/robots.txt","w",encoding="utf-8").write("User-agent: *\nAllow: /\n"+"".join(f"Disallow: {pre}/{x}\n" for x in ("login","id/login","en/login","ajukan","id/ajukan","en/ajukan","profil","id/profil","en/profil","pesan","id/pesan","en/pesan","tiket","id/tiket","en/tiket","developers","id/developers","en/developers"))+f"Sitemap: {BASE}/sitemap.xml\nSitemap: {BASE}/sitemap-id.xml\nSitemap: {BASE}/sitemap-semua.xml\n")

# ---- sw.js: service worker (offline + cepat). VER ikut build, jadi cache versi lama dibuang otomatis ----
# cangkang offline: halaman utama dua bahasa + semua CSS/JS (dengan ?v= yang sama persis dengan yang diminta halaman) + data event.
# Diunduh service worker saat dipasang, jadi situs langsung bisa dibuka tanpa sinyal tanpa menunggu tiap halaman dikunjungi.
SHELL_PAGES=["index","event","gunung","bantuan"]
pre_pages,pre_assets=[""],[]   # "" = halaman akar (start_url aplikasi terpasang): pengalih kecil ke /id/ atau /en/, harus ada di cache agar aplikasi bisa dibuka tanpa sinyal
for l in LANGS:
    for p in SHELL_PAGES:
        pre_pages.append(f"{l}/{path(p)}")
        for a in re.findall(r'(?:href|src)="\.\./((?:css|js)/[^"]+)"',open(f"{ROOT}/{l}/{p}.html",encoding="utf-8").read()):
            if a not in pre_assets: pre_assets.append(a)
pre_assets+=[x for x in ("assets/favicon.svg",) if os.path.exists(f"{ROOT}/{x}")]
PRE=json.dumps({"pages":pre_pages,"assets":pre_assets,"data":["data/events.json"] if os.path.exists(ROOT+"/data/events.json") else []},separators=(",",":"))
sw=open(ROOT+"/src/sw.js",encoding="utf-8").read().replace("__VER__",VER)
sw,n=re.subn(r"var PRE = .*?; /\*PRE\*/",lambda m:"var PRE = "+PRE+"; /*PRE*/",sw); assert n==1
open(ROOT+"/sw.js","w",encoding="utf-8").write(sw)
print("selesai ->",BASE,"|",len(EV),"event statis,",len(POSTS),"tulisan blog")

import runpy; runpy.run_path(f"{ROOT}/tools/canon_event.py")
import pwa_static; print("pwa_static: halaman statis diperbarui:",pwa_static.run(ROOT))  # manifest + meta aplikasi + navigasi bawah untuk halaman event/kota/bulan
import seo_id  # pengaman akhir halaman Indonesia: judul/deskripsi unik, canonical, footer relevan, tanpa footer di pesan, tautan tidak patah
_r=seo_id.run(ROOT,BASE)
print(f"seo_id: {_r['halaman']} halaman Indonesia | dibedakan/diperbaiki otomatis: {len(_r['diperbaiki'])} | masalah: {len(_r['masalah'])} | tanpa tautan masuk: {len(_r['yatim'])}")
for _k in ("diperbaiki","masalah","yatim"):
    for _x in _r[_k][:15]: print(f"  [{_k}] {_x}")
