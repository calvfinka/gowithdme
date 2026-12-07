"""Periksa meta description halaman event: tidak boleh ada kalimat yang seluruh angka rupiahnya SUDAH muncul di kalimat sebelumnya
(harga diulang oleh deskripsi). Daftar tier yang memuat angka baru tetap sah.
Pakai:  python3 tests/meta_desc_check.py            (bangun situs di salinan sementara lalu periksa; tidak mengubah repo)
        python3 tests/meta_desc_check.py --scan DIR (periksa folder hasil build yang sudah ada)"""
import glob, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

def amounts(t):
    return [re.sub(r"\D", "", m) for m in re.findall(r"(?:rp\.?|idr)\s?(\d[\d.,]*)", t, re.I) if re.sub(r"\D", "", m)]

def ulang(meta):
    seen, dup = set(), []
    for i, sent in enumerate(re.split(r"(?<=[.!?])\s+", meta)):
        a = set(amounts(sent))
        if i > 0 and a and a <= seen: dup.append(sorted(a))
        seen |= a
    return dup

def scan(d):
    bad, n = [], 0
    for f in sorted(glob.glob(os.path.join(d, "*", "e", "*.html"))):
        h = open(f, encoding="utf-8").read(); m = re.search(r'<meta name="description" content="([^"]*)"', h)
        if not m: continue
        n += 1; dup = ulang(m.group(1))
        if dup: bad.append((os.path.relpath(f, d), dup, m.group(1)[:140]))
    return n, bad

if __name__ == "__main__":
    if "--scan" in sys.argv: d = os.path.abspath(sys.argv[sys.argv.index("--scan") + 1]); tmp = None
    else:
        tmp = tempfile.mkdtemp(); d = os.path.join(tmp, "s")
        shutil.copytree(ROOT, d, ignore=shutil.ignore_patterns(".git", "node_modules"))
        env = dict(os.environ, GWM_SITE=os.environ.get("GWM_SITE", "https://gowithdme.com"))
        r = subprocess.run([sys.executable, "tools/build.py"], cwd=d, env=env, capture_output=True, text=True)
        if r.returncode: print(r.stdout[-400:], r.stderr[-400:]); sys.exit(2)
    n, bad = scan(d)
    for p, dup, t in bad[:15]: print("ULANG ", p, dup, "|", t)
    print(f"{n} meta description diperiksa, {len(bad)} punya kalimat yang hanya mengulang harga.")
    if tmp: shutil.rmtree(tmp, ignore_errors=True)
    sys.exit(1 if bad else 0)
