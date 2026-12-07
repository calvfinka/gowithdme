git pull && python3 hapus-mode-app.py && rm hapus-mode-app.py# Kembalikan PWA ke tampilan website biasa (tanpa panel bawah) dan tampilkan nomor build di footer.
# Jalankan dari folder utama repo: python3 hapus-mode-app.py   (aman dijalankan ulang)
import os, re, glob, shutil

def rd(p): return open(p, encoding="utf-8", newline="").read()
def wr(p, s): open(p, "w", encoding="utf-8", newline="").write(s)
def sub(p, pola, ganti):
    s = rd(p); n = re.sub(pola, lambda m: ganti, s, flags=re.S)
    if n != s: wr(p, n)

if not os.path.exists("tools/build.py"): raise SystemExit("Jalankan dari folder utama repo.")

shutil.rmtree("js/pwa-ui", ignore_errors=True)
for f in ("css/pwa-ui.css", "src/_pwa_home.html", "tests/pwa-ui-core.test.mjs"):
    if os.path.exists(f): os.remove(f)

LINK = r'<link rel="stylesheet" href="\.\./css/pwa-ui\.css[^"]*">\r?\n'
SKRIP = r'<script src="\.\./js/pwa-ui/[\w-]+\.js[^"]*"></script>'
sub("src/_head.html", LINK, "")
sub("src/_head.html", SKRIP + r"\r?\n", "")
sub("src/index.html", r"\{\{>pwa_home\}\}\r?\n", "")
sub("src/index.html", SKRIP, "")

sub("tools/build.py", r"""        h=h\.replace\("</body>",'<script src="\.\./js/pwa-ui/shell\.js">[^\n]*\n""", "")
sub("tools/build.py", re.escape(r"(?:pwa-ui/)?"), "")
sub("js/ajakan.js", r"/\* Gabung satu ajakan dari luar halaman rincian.*?(?=window\.IB_Ajakan=)", "")
sub("js/ajakan.js", re.escape("mine:mine,join:join}"), "mine:mine}")
sub("js/teman.js", r'draw\(\);\r?\n    /\* teman\?new=1.*?openForm\(\)\}\)\}', "draw()})}")
sub("manifest.webmanifest", "#FAFAF7", "#FFFFFF")

# nomor build di footer: di sumber (dipakai tiap build) dan di halaman yang sudah jadi
LABEL = '<small class="foot-ver">Build {{build}}</small>'
s = rd("src/_foot.html")
if "foot-ver" not in s: wr("src/_foot.html", s.replace("</nav></div>", "</nav>" + LABEL + "</div>"))
s = rd("tools/build.py")
if '"{{build}}"' not in s:
    anchor = '        h=h.replace("{{lang}}",l)'
    assert s.count(anchor) == 1, "build.py berbeda dari perkiraan"
    wr("tools/build.py", s.replace(anchor, '        h=h.replace("{{build}}",VER)\n' + anchor))

ver = re.search(r'var VER = "(\w+)"', rd("sw.js")).group(1)
for p in glob.glob("id/*.html") + glob.glob("en/*.html"):
    sub(p, LINK, "")
    sub(p, r'<script src="\.\./js/pwa-ui/shell\.js[^"]*"></script>\r?\n', "")
    sub(p, SKRIP, "")
    sub(p, r'<main class="pw-home".*?</main>\r?\n(?:\r?\n)?', "")
    s = rd(p)
    if 'class="foot"' in s and "foot-ver" not in s:
        wr(p, s.replace("</nav></div>", "</nav>" + LABEL.replace("{{build}}", ver) + "</div>", 1))
print("Selesai. Mode aplikasi dihapus.")
