# SEO event yang sudah lewat. Skrip pasca-build: jalan SETELAH tools/build.py, tidak mengubah file lama.
#
#  1. sitemap.xml    : URL /id/e/<slug> dan /en/e/<slug> milik event yang sudah lewat (H+1) dikeluarkan.
#  2. id/e, en/e     : halaman event lewat TETAP ada (bukan 404) dan diubah:
#                        - label "Event ini sudah selesai"
#                        - JSON-LD eventStatus -> STATUS_LEWAT (lihat catatan di bawah)
#                        - tombol Beli Tiket / Buka di GoWithDME diganti "Lihat Event Lainnya"
#                        - blok "Event berikutnya" 3..6 event: artis sama > kota sama > kategori sama,
#                          bila kurang dari 3 ditambah event terdekat di wilayah yang sama, terakhir event terdekat nasional.
#  Logika hapus permanen 12 bulan (supabase/hapus_event_lama.sql) TIDAK disentuh.
#
# Pakai:
#   python3 tools/event_lewat.py                 dry-run (default): hanya laporan, tidak menulis apa pun
#   python3 tools/event_lewat.py --apply         tulis sitemap.xml + halaman event
#   python3 tools/event_lewat.py --sample SLUG   tampilkan hasil patch satu halaman (dry-run)
#   --root <folder>  jalankan pada salinan repo;  env GWM_TODAY=YYYY-MM-DD untuk menguji tanggal lain
#   env GWM_EVENT_LEWAT=off  -> tidak melakukan apa pun (sakelar darurat)
#
# Idempoten: halaman yang sudah ditambal ditandai <!--gw-lewat--> dan dilewati. build.py membuat ulang semua halaman
# dari nol, jadi cara mengembalikan ke keadaan semula = jalankan lagi python3 tools/build.py (tanpa skrip ini).
#
# CATATAN eventStatus: nilai https://schema.org/EventCompleted TIDAK ada di schema.org (EventStatusType hanya:
# EventScheduled, EventCancelled, EventPostponed, EventRescheduled, EventMovedOnline). Nilai tak dikenal diabaikan Google,
# dan bisa memicu peringatan di Search Console. Diset sesuai permintaan; untuk beralih ke nilai sah cukup ubah STATUS_LEWAT
# (atau env GWM_STATUS_LEWAT=https://schema.org/EventScheduled; endDate yang sudah lewat tetap menandai event selesai).
import os, re, sys, json, html as _h
from datetime import datetime, timedelta, timezone

STATUS_LEWAT = os.environ.get("GWM_STATUS_LEWAT", "https://schema.org/EventCompleted")
STATUS_ASAL = "https://schema.org/EventScheduled"
MIN_REKO, MAX_REKO = 3, 6
MARK, MARK_END = "<!--gw-lewat-->", "<!--/gw-lewat-->"
LANGS = ("id", "en")

TXT = {
    "id": {"label": "Event ini sudah selesai", "held": "digelar pada", "cta": "Lihat Event Lainnya", "h": "Event berikutnya",
           "artist": "artis yang sama", "city": "kota yang sama", "cat": "kategori yang sama", "region": "wilayah yang sama", "near": "event terdekat",
           "banner": re.compile(r"^Event ini sudah selesai digelar pada (.*)\.$", re.S)},
    "en": {"label": "This event has ended", "held": "held on", "cta": "See Other Events", "h": "Next events",
           "artist": "same artist", "city": "same city", "cat": "same category", "region": "same region", "near": "nearest event",
           "banner": re.compile(r"^This event already took place on (.*)\.$", re.S)},
}
MON = {"id": ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
       "en": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]}


def today_wib():
    """Hari ini menurut WIB (UTC+7), sama seperti build.py. GWM_TODAY menimpa untuk uji."""
    t = os.environ.get("GWM_TODAY")
    return t or (datetime.now(timezone.utc) + timedelta(hours=7)).date().isoformat()


def end_of(e):
    return (e.get("end_date") or e["event_date"])[:10]


def is_past(e, today):
    """H+1: event lewat bila hari terakhirnya < hari ini. Event yang berakhir hari ini masih 'mendatang'."""
    return end_of(e) < today


def fdate(l, d):
    y, m, dd = d[:10].split("-")
    return f"{int(dd)} {MON[l][int(m) - 1]} {y}" if l == "id" else f"{MON[l][int(m) - 1]} {int(dd)}, {y}"


# ---------------------------------------------------------------- sitemap
_URL = re.compile(r"<url>.*?</url>", re.S)
_EV_LOC = re.compile(r"<loc>[^<]*/(?:id|en)/e/([^<]+)</loc>")


def sitemap_filter(xml, EV, today):
    """Hapus blok <url> halaman event yang sudah lewat. Halaman lain (beranda, kota, bulan, info) tidak disentuh.
    Mengembalikan (xml_baru, [slug yang dikeluarkan per URL])."""
    past = {e["slug"] for e in EV if is_past(e, today)}
    removed = []

    def keep(m):
        mm = _EV_LOC.search(m.group(0))
        if mm and mm.group(1) in past:
            removed.append(mm.group(1))
            return ""
        return m.group(0)

    return _URL.sub(keep, xml), removed


# ---------------------------------------------------------------- wilayah (dari js/regions.js)
def load_regions(root):
    """city -> macro-wilayah, dibaca dari js/regions.js (sumber yang sama dengan filter lokasi di situs)."""
    try:
        s = open(os.path.join(root, "js", "regions.js"), encoding="utf-8").read()

        def grab(n):
            return json.loads(re.search(r"window\." + n + r"\s*=\s*(\{.*?\n\});", s, re.S).group(1))

        reg, mac = grab("IB_REGIONS"), grab("IB_MACRO")
    except Exception as x:
        print("event_lewat: js/regions.js tidak terbaca (%s); tahap 'wilayah' dilewati." % x)
        return {}
    prov2mac = {p: m for m, ps in mac.items() for p in ps}
    return {c.strip().lower(): prov2mac.get(p) for p, cs in reg.items() for c in cs}


# ---------------------------------------------------------------- artis (dari halaman hasil build)
_ART = re.compile(r'href="https?://artis\.gowithdme\.com/(?:id|en)/([^"/#?]+)')


def artists_of(root, slug):
    """Slug artis yang ditautkan build.py di halaman event (memakai parser lineup milik build.py, bukan tebakan baru)."""
    try:
        return set(_ART.findall(open(os.path.join(root, "id", "e", slug + ".html"), encoding="utf-8").read()))
    except OSError:
        return set()


# ---------------------------------------------------------------- rekomendasi
def recommend(e, EV, today, art, reg, limit=MAX_REKO, minimum=MIN_REKO):
    """Urutan prioritas: artis sama > kota sama > kategori sama. Bila < minimum: + event terdekat di wilayah sama,
    lalu (jaring pengaman terakhir) event terdekat nasional. Hanya event mendatang, tanpa event itu sendiri.
    Hasil: [(event, [alasan...])], paling banyak `limit`."""
    cands = sorted((x for x in EV if x["slug"] != e["slug"] and not is_past(x, today)), key=lambda x: (x["event_date"][:10], x["title"]))
    mac = lambda x: reg.get((x.get("city") or "").strip().lower())
    my_mac = mac(e)
    my_art = art.get(e["slug"], set())
    city = (e.get("city") or "").strip().lower()
    # artis sama: yang paling banyak berbagi artis dulu (festival besar punya banyak nama), lalu menurut tanggal
    c_art = sorted([x for x in cands if my_art & art.get(x["slug"], set())], key=lambda x: (-len(my_art & art.get(x["slug"], set())), x["event_date"][:10], x["title"]))
    c_city = [x for x in cands if city and (x.get("city") or "").strip().lower() == city]
    # kategori sama: yang sewilayah dulu (relevan bagi pembaca), lalu menurut tanggal
    c_cat = sorted([x for x in cands if e.get("category") and x.get("category") == e.get("category")],
                   key=lambda x: (not (my_mac and mac(x) == my_mac), x["event_date"][:10], x["title"]))
    picked, seen = [], set()

    def take(lst, why):
        for x in lst:
            if len(picked) >= limit: return
            if x["slug"] not in seen:
                seen.add(x["slug"]); picked.append([x, [why]])

    take(c_art, "artist"); take(c_city, "city"); take(c_cat, "cat")
    if len(picked) < minimum:
        take([x for x in cands if my_mac and mac(x) == my_mac], "region")
    if len(picked) < minimum:
        take(cands, "near")
    for p in picked:   # alasan tambahan yang juga cocok (mis. artis sama + kota sama)
        x = p[0]
        extra = []
        if "artist" not in p[1] and my_art & art.get(x["slug"], set()): extra.append("artist")
        if "city" not in p[1] and city and (x.get("city") or "").strip().lower() == city: extra.append("city")
        if "cat" not in p[1] and e.get("category") and x.get("category") == e.get("category"): extra.append("cat")
        p[1] = p[1] + extra
    return [(x, w) for x, w in picked]


# ---------------------------------------------------------------- tambal halaman
_BANNER = re.compile(r'<p class="end"><b>(.*?)</b>.*?</p>', re.S)
_CTA = re.compile(r'<p><a class="b" href="\.\./event\?e=[^"]*">[^<]*</a>(?: <a class="b l" href="[^"]*" rel="noopener nofollow" target="_blank">[^<]*</a>)?</p>')
_OLDREL = re.compile(r'<h2>(?:Event terkait|Related events)</h2>(?:<ul>.*?</ul>|<p>[^<]*</p>)<p><a href="\.\./event">[^<]*</a></p>', re.S)
_STATUS = re.compile(r'("eventStatus":\s*")' + re.escape(STATUS_ASAL) + '"')


def reco_html(l, recs):
    t = TXT[l]
    li = "".join('<li><a href="%s">%s</a> <small>%s%s · %s</small></li>' % (
        _h.escape(x["slug"], quote=True), _h.escape((x.get("title_en") if l == "en" and x.get("title_en") else x["title"])),
        _h.escape(fdate(l, x["event_date"])), (" · " + _h.escape(x["city"])) if x.get("city") else "", _h.escape(" · ".join(t[w] for w in why)))
        for x, why in recs)
    return f'<h2>{t["h"]}</h2><ul>{li}</ul>'


def patch_page(h, l, recs, status=None):
    """Tambal HTML satu halaman event lewat. Mengembalikan (html_baru, laporan dict). Idempoten."""
    status = status or STATUS_LEWAT
    t = TXT[l]
    if MARK in h:
        return h, {"skip": "sudah ditambal"}
    rep = {}
    # 1) label selesai (menggantikan banner lama; tanggal lama dipertahankan)
    m = _BANNER.search(h)
    if m:
        d = t["banner"].match(_h.unescape(m.group(1)).strip())
        when = f' · {t["held"]} {_h.escape(_h.unescape(d.group(1)))}.' if d else ""
        h = h[:m.start()] + f'<p class="end" role="status"><b>{t["label"]}</b>{when}</p>' + h[m.end():]
        rep["label"] = "ganti banner"
    else:
        rep["label"] = "tanpa banner lama (disisipkan)"
        h = re.sub(r"(</h1>)", r'\1' + f'<p class="end" role="status"><b>{t["label"]}</b></p>', h, count=1)
    # 2) JSON-LD eventStatus
    h, n = _STATUS.subn(lambda mm: mm.group(1) + status + '"', h, count=1)
    rep["status"] = n
    # 3) CTA + rekomendasi tepat di bawahnya; blok rekomendasi lama dibuang agar tidak dobel
    h = _OLDREL.sub("", h, count=1)
    cta = f'<p><a class="b" href="../event">{t["cta"]}</a></p>'
    block = f'{MARK}{cta}{reco_html(l, recs)}{MARK_END}'
    h, n = _CTA.subn(lambda mm: block, h, count=1)
    rep["cta"] = n
    if not n:   # pola tombol tidak ditemukan (template berubah): sisipkan setelah <dl>
        h = re.sub(r"(</dl>)", lambda mm: mm.group(1) + block, h, count=1)
    # 4) jaring pengaman: tidak boleh ada tautan tiket tersisa di halaman lewat
    h = re.sub(r'\s?<a class="b l" href="[^"]*" rel="noopener nofollow" target="_blank">(?:Beli tiket / info resmi|Tickets / official info)</a>', "", h)
    return h, rep


# ---------------------------------------------------------------- utama
def run(root, apply=False, sample=None):
    today = today_wib()
    EV = [e for e in json.load(open(os.path.join(root, "data", "events.json"), encoding="utf-8")) if e.get("slug") and e.get("title") and e.get("event_date")]
    if not EV:
        print("event_lewat: data/events.json kosong, dihentikan agar tidak salah ubah."); return 1
    reg = load_regions(root)
    art = {e["slug"]: artists_of(root, e["slug"]) for e in EV}
    past = [e for e in EV if is_past(e, today)]
    up = [e for e in EV if not is_past(e, today)]
    print(f"event_lewat [{'APPLY' if apply else 'DRY-RUN'}] hari ini (WIB) = {today}: {len(EV)} event, {len(past)} lewat, {len(up)} mendatang")

    # sitemap
    sp = os.path.join(root, "sitemap.xml"); xml = open(sp, encoding="utf-8").read()
    new, removed = sitemap_filter(xml, EV, today)
    n0, n1 = len(re.findall("<loc>", xml)), len(re.findall("<loc>", new))
    print(f"sitemap.xml: {n0} URL -> {n1} URL (keluar {len(removed)} URL = {len(set(removed))} event lewat; event tanpa terjemahan EN hanya punya URL /id)")
    left_past = [s for s in re.findall(r"/(?:id|en)/e/([^<]+)</loc>", new) if s in {e['slug'] for e in past}]
    print(f"  event lewat tersisa di sitemap setelah filter: {len(left_past)} (harus 0)")
    # halaman event
    pages = rep_tier = 0; kurang = []; contoh = {}
    tiers = {"artist": 0, "city": 0, "cat": 0, "region": 0, "near": 0}
    patched = {}
    for e in past:
        recs = None
        for l in LANGS:
            p = os.path.join(root, l, "e", e["slug"] + ".html")
            if not os.path.exists(p): print("  PERINGATAN: tidak ada", p); continue
            if recs is None:
                recs = recommend(e, EV, today, art, reg)
                if len(recs) < MIN_REKO: kurang.append(e["slug"])
                for _, w in recs: tiers[w[0]] += 1
            h = open(p, encoding="utf-8").read()
            nh, rep = patch_page(h, l, recs)
            if "skip" in rep: continue
            patched[p] = nh; pages += 1; contoh[(l, e["slug"])] = (nh, rep, recs)
    print(f"halaman event lewat yang akan ditambal: {pages} (id+en)")
    print("  sumber rekomendasi (alasan utama, semua event lewat):", tiers)
    print(f"  event lewat dengan rekomendasi < {MIN_REKO}: {len(kurang)} {kurang[:5]}")
    unk = sorted({(e.get('city') or '').strip() for e in EV if (e.get('city') or '').strip().lower() not in reg})
    if unk: print(f"  kota tanpa peta wilayah di js/regions.js ({len(unk)}): {', '.join(unk)} -> jatuh ke 'event terdekat'")

    if sample:
        for l in LANGS:
            k = (l, sample)
            if k in contoh:
                nh, rep, recs = contoh[k]
                print(f"\n--- sampel {l}/e/{sample}: {rep}")
                print("  rekomendasi:", [(x['slug'], w) for x, w in recs])
        return 0
    if not apply:
        print("DRY-RUN selesai: tidak ada berkas diubah. Jalankan dengan --apply untuk menulis."); return 0
    open(sp, "w", encoding="utf-8").write(new)
    for p, nh in patched.items(): open(p, "w", encoding="utf-8").write(nh)
    print(f"APPLY selesai: sitemap.xml + {len(patched)} halaman ditulis.")
    return 0


if __name__ == "__main__":
    if os.environ.get("GWM_EVENT_LEWAT", "").lower() == "off":
        print("event_lewat: dimatikan (GWM_EVENT_LEWAT=off)."); sys.exit(0)
    argv = sys.argv[1:]
    root = os.path.abspath(argv[argv.index("--root") + 1]) if "--root" in argv else os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    sample = argv[argv.index("--sample") + 1] if "--sample" in argv else None
    sys.exit(run(root, apply="--apply" in argv, sample=sample))
