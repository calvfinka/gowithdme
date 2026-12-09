# Pengaman SEO halaman Indonesia (/id/jelajah, /id/kota/*, /id/bulan/*, /id/e/*). Dipanggil di akhir tools/build.py.
# Yang dijaga (hanya bahasa Indonesia; /en/ tidak disentuh):
#   1. <title> dan meta description UNIK di semua halaman SEO (bila kembar: dibedakan otomatis, deterministik).
#   2. <link rel="canonical"> ada dan menunjuk ke alamat halaman itu sendiri.
#   3. Footer ada, berisi Bantuan/FAQ, Kontak, Privasi, Syarat, Hak Cipta, Instagram, dan tautan kontekstualnya RELEVAN
#      (halaman kota: hanya kota itu; halaman event: hanya kota event itu).
#   4. Halaman pesan TIDAK boleh berfooter (layar penuh seperti WhatsApp).
#   5. Tautan internal tidak patah; halaman yatim (tanpa tautan masuk) dilaporkan.
# Pakai:  python3 tools/seo_id.py [--strict]     (--strict: keluar dengan kode 1 bila ada masalah yang tidak bisa diperbaiki otomatis)
import os, re, sys, json, html as _h
from urllib.parse import urldefrag

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("GWM_SITE", "https://gowithdme.com").rstrip("/")
TITLE = re.compile(r"<title>(.*?)</title>", re.S)
DESC = re.compile(r'(<meta name="description" content=")(.*?)(")', re.S)
CANON = re.compile(r'<link rel="canonical" href="(.*?)"')
FOOT = re.compile(r'<footer class="sf".*?</footer>', re.S)
HREF = re.compile(r'<a\s[^>]*?href="([^"]+)"')
OGT = re.compile(r'(<meta (?:property="og:title"|name="twitter:title") content=")(.*?)(")', re.S)
OGD = re.compile(r'(<meta (?:property="og:description"|name="twitter:description") content=")(.*?)(")', re.S)
SUF = " | GoWithDME"
MUST = (("bantuan", "Bantuan/FAQ"), ("bantuan#kontak", "Kontak"), ("privacy", "Privasi"), ("terms", "Syarat"),
        ("hak-cipta", "Hak Cipta"), ("instagram.com/gowithdme", "Instagram"))


def seo_pages(root):
    out = ["id/jelajah.html"] if os.path.exists(f"{root}/id/jelajah.html") else []
    for d in ("kota", "bulan", "e"):
        p = f"{root}/id/{d}"
        if os.path.isdir(p): out += [f"id/{d}/{f}" for f in sorted(os.listdir(p)) if f.endswith(".html")]
    return out


def url_of(base, rel): return f"{base}/{rel[:-5]}"


def _read(root, rel): return open(f"{root}/{rel}", encoding="utf-8").read()


def _write(root, rel, s): open(f"{root}/{rel}", "w", encoding="utf-8").write(s)


def _hint(h, rel):
    """Pembeda alami untuk halaman kembar: lokasi atau tanggal dari data terstruktur halaman itu; terakhir nomor urut."""
    out = []
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', h, re.S):
        try: d = json.loads(m.group(1))
        except Exception: continue
        for x in (d if isinstance(d, list) else [d]):
            if isinstance(x, dict) and x.get("@type") in ("Event", "MusicEvent", "Festival", "SportsEvent", "ExhibitionEvent"):
                loc = x.get("location") or {}
                if isinstance(loc, dict) and loc.get("name"): out.append(str(loc["name"]))
                if x.get("startDate"): out.append(str(x["startDate"])[:10])
    return out


def _uniq(root, pages, pat, label, fix, issues, fixed):
    """Cari nilai kembar di antara halaman; bedakan yang ke-2 dan seterusnya. pat: TITLE atau DESC."""
    seen = {}
    for rel in pages:
        h = _read(root, rel); m = pat.search(h)
        if not m: issues.append(f"{rel}: {label} kosong"); continue
        v = (m.group(1) if pat is TITLE else m.group(2)).strip()
        if not v: issues.append(f"{rel}: {label} kosong"); continue
        seen.setdefault(v, []).append(rel)
    for v, rels in seen.items():
        if len(rels) < 2: continue
        used = set(seen)
        for n, rel in enumerate(rels[1:], 2):
            if not fix: issues.append(f"{rel}: {label} kembar dengan {rels[0]}"); continue
            h = _read(root, rel); hints = _hint(h, rel) + [f"No. {n}"]
            base = v[:-len(SUF)] if (pat is TITLE and v.endswith(SUF)) else v
            for ht in hints:
                nv = f"{base} – {ht}{SUF}" if pat is TITLE else v.rstrip() + f" ({ht})."
                if nv not in used and nv != v: break
            used.add(nv)
            if pat is TITLE:
                h = TITLE.sub(lambda m: f"<title>{nv}</title>", h, 1)
                nb = nv[:-len(SUF)] if nv.endswith(SUF) else nv
                h = OGT.sub(lambda m: m.group(1) + (nb if m.group(2).strip() == base else m.group(2)) + m.group(3), h)
            else:
                h = DESC.sub(lambda m: m.group(1) + nv + m.group(3), h, 1)
                h = OGD.sub(lambda m: m.group(1) + (nv if m.group(2).strip() == v else m.group(2)) + m.group(3), h)
            _write(root, rel, h); fixed.append(f"{rel}: {label} kembar -> dibedakan")


def _canon(root, base, pages, fix, issues, fixed):
    for rel in pages:
        h = _read(root, rel); want = url_of(base, rel); m = CANON.search(h)
        if m and m.group(1) == want: continue
        if not fix: issues.append(f"{rel}: canonical {'salah' if m else 'tidak ada'}"); continue
        tag = f'<link rel="canonical" href="{want}">'
        h = CANON.sub(lambda mm: f'<link rel="canonical" href="{want}"', h, 1) if m else TITLE.sub(lambda mm: mm.group(0) + tag, h, 1)
        _write(root, rel, h); fixed.append(f"{rel}: canonical {'diperbaiki' if m else 'ditambahkan'}")


def _slug_city(h):
    m = re.search(r'<nav[^>]*>.*?href="\.\./kota/([a-z0-9-]+)"', h, re.S)
    return m.group(1) if m else None


def _footers(root, pages, issues):
    for rel in pages:
        h = _read(root, rel); m = FOOT.search(h)
        if not m: issues.append(f"{rel}: footer tidak ada"); continue
        f = m.group(0); hr = HREF.findall(f)
        for need, nm in MUST:
            if not any(need in x for x in hr): issues.append(f"{rel}: footer tanpa {nm}")
        kota = [re.sub(r"^(\.\./)*kota/", "", x).split("#")[0] for x in hr if re.search(r"(^|/)kota/", x)]
        if rel.startswith("id/kota/"):
            s = os.path.basename(rel)[:-5]; city = re.sub(r"-\d{4}-\d{2}$", "", s)
            bad = [k for k in kota if k != city and not k.startswith(city + "-")]
            if bad: issues.append(f"{rel}: footer memuat kota lain: {', '.join(sorted(set(bad)))}")
        elif rel.startswith("id/e/"):
            city = _slug_city(h)
            bad = [k for k in kota if not city or not (k == city or k.startswith(city + "-"))]
            if bad: issues.append(f"{rel}: footer memuat kota selain kota event: {', '.join(sorted(set(bad)))}")


def _pesan(root, issues, fixed, fix):
    for l in ("id", "en"):
        rel = f"{l}/pesan.html"
        if not os.path.exists(f"{root}/{rel}"): continue
        h = _read(root, rel)
        if FOOT.search(h) or '<footer' in h:
            if fix: _write(root, rel, re.sub(r"<footer\b.*?</footer>", "", h, flags=re.S)); fixed.append(f"{rel}: footer dibuang (pesan = layar penuh)")
            else: issues.append(f"{rel}: halaman pesan berfooter")


def _links(root, issues):
    allp = []
    for dp, _, fs in os.walk(f"{root}/id"):
        allp += [os.path.relpath(os.path.join(dp, f), root) for f in fs if f.endswith(".html")]
    inbound = {}
    def exists(p): return os.path.isfile(p) or os.path.isfile(p + ".html") or os.path.isfile(os.path.join(p, "index.html"))
    for rel in allp:
        h = _read(root, rel); here = os.path.dirname(f"{root}/{rel}")
        for x in set(HREF.findall(h)):
            x = urldefrag(x)[0].split("?")[0]
            if not x or re.match(r"^(https?:|mailto:|tel:|javascript:|data:|//)", x): continue
            p = os.path.normpath(os.path.join(root if x.startswith("/") else here, x.lstrip("/") if x.startswith("/") else x))
            if not exists(p): issues.append(f"{rel}: tautan patah -> {x}"); continue
            t = os.path.relpath(p if os.path.isfile(p) else (p + ".html" if os.path.isfile(p + ".html") else os.path.join(p, "index.html")), root)
            if t != rel: inbound.setdefault(t, set()).add(rel)
    return [r for r in seo_pages(root) if not inbound.get(r)]


def run(root=ROOT, base=BASE, fix=True):
    """Hasil: {'diperbaiki':[...], 'masalah':[...], 'yatim':[...], 'halaman':n}."""
    pages = seo_pages(root); issues, fixed = [], []
    _uniq(root, pages, TITLE, "judul", fix, issues, fixed)
    _uniq(root, pages, DESC, "deskripsi", fix, issues, fixed)
    _canon(root, base, pages, fix, issues, fixed)
    _footers(root, pages, issues)
    _pesan(root, issues, fixed, fix)
    orphans = _links(root, issues)
    return {"diperbaiki": fixed, "masalah": issues, "yatim": orphans, "halaman": len(pages)}


if __name__ == "__main__":
    r = run()
    print(f"seo_id: {r['halaman']} halaman Indonesia diperiksa | diperbaiki otomatis: {len(r['diperbaiki'])} | masalah: {len(r['masalah'])} | yatim: {len(r['yatim'])}")
    for k in ("diperbaiki", "masalah", "yatim"):
        for x in r[k][:20]: print(f"  [{k}] {x}")
    if "--strict" in sys.argv and r["masalah"]: sys.exit(1)
