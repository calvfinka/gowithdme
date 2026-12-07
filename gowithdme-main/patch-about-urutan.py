#!/usr/bin/env python3
"""Halaman Tentang: 'Apa itu GoWithDME' jadi paling atas; foto + profil + cerita + perjalanan pindah ke bagian bawah.
Jalankan dari root proyek:  python3 patch-about-urutan.py   (aman dijalankan ulang), lalu  python3 tools/build.py"""
import os, re, sys
R = os.getcwd()
if not os.path.exists(f"{R}/css/about.css"):
    sys.exit("Jalankan dari folder root proyek (yang berisi css/about.css).")

TITLE = {"id": ("Tentang GoWithDME", "Di balik GoWithDME"),
         "en": ("About GoWithDME", "Behind GoWithDME")}

def reorder(lang):
    path = f"{R}/src/about.{lang}.body.html"
    s = open(path, encoding="utf-8").read()
    if 'class="au-top"' in s:
        print("sudah  :", path); return
    L = s.split("\n")
    try:
        h = next(i for i, l in enumerate(L) if l.startswith('<header class="au-hero">'))
        a = next(i for i, l in enumerate(L) if 'id="apa-itu"' in l and l.startswith("<section"))
        f = next(i for i, l in enumerate(L) if l.startswith('<p class="au-foot"'))
    except StopIteration:
        sys.exit(f"Struktur {path} tidak dikenali; tidak diubah.")
    if not (h == a - 4 and 'au-facts' in L[h + 1] and a < f):
        sys.exit(f"Urutan baris di {path} berbeda dari yang diharapkan; tidak diubah.")
    top_t, founder_t = TITLE[lang]
    hero = L[h]
    hero = hero.replace('<header class="au-hero">', '<div class="au-hero au-founder" id="pendiri">', 1)
    hero = re.sub(r"</header>\s*$", "</div>", hero)
    hero = re.sub(r"<h1>.*?</h1>", f"<h2>{founder_t}</h2>", hero, count=1)
    hero = re.sub(r'<p class="au-p" style="margin-top:12px">.*?</p>', "", hero, count=1)
    top = f'<header class="au-top"><h1>{top_t}</h1></header>'
    new = L[:h] + [top, L[a]] + L[a + 1:f] + [hero] + L[h + 1:a] + L[f:]
    open(path, "w", encoding="utf-8").write("\n".join(new)); print("diubah :", path)

for lg in ("id", "en"):
    reorder(lg)

css = f"{R}/css/about.css"
c = open(css, encoding="utf-8").read()
M = "/* urutan Tentang: Apa itu di atas, pendiri di bawah */"
if M not in c:
    c = c.rstrip("\n") + "\n" + M + """
.au-top{padding:2px 0 0}
.au-top h1{margin:0;font-size:clamp(1.9rem,6.5vw,2.8rem);line-height:1.1;letter-spacing:-.03em;font-weight:800}
.au-top+.au-sec{margin-top:18px}
.au-id h2{margin:0;font-size:clamp(1.5rem,5.5vw,2.1rem);line-height:1.15;letter-spacing:-.03em;font-weight:800}
.about-pro .au-hero.au-founder{margin-top:44px;padding-top:30px;border-top:1px solid var(--line)}
"""
    open(css, "w", encoding="utf-8").write(c); print("diubah : css/about.css")
else:
    print("sudah  : css/about.css")
print("\nSelesai. Lalu jalankan:  python3 tools/build.py")
