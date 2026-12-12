#!/usr/bin/env bash
# Memasang halaman /developers (idempoten: aman dijalankan berulang), membangun situs, lalu mengembalikan file hasil build
# yang TIDAK terkait (mis. halaman event yang bergeser karena tanggal), supaya commit hanya berisi perubahan halaman ini.
# Jalankan dari akar repo situs:  bash tools/pasang_developers.sh
set -e
cd "$(dirname "$0")/.."
GIT=0; git rev-parse --is-inside-work-tree >/dev/null 2>&1 && GIT=1
if [ "$GIT" = 1 ] && ! git diff --quiet; then
  echo "Ada perubahan yang belum di-commit. Commit atau 'git stash' dulu, lalu jalankan lagi."; git status --short | head -8; exit 1
fi
python3 - <<'PY'
import re
p="tools/build.py"; s=open(p,encoding="utf-8").read(); o=s
m=re.search(r'PAGES=\[[^\]]*\]',s); assert m,"daftar PAGES tidak ditemukan"
if '"developers"' not in m.group(0): s=s[:m.start()]+m.group(0)[:-1]+',"developers"]'+s[m.end():]
m=re.search(r'NOINDEX=\([^)]*\)',s); assert m,"NOINDEX tidak ditemukan"
if '"developers"' not in m.group(0): s=s[:m.start()]+m.group(0)[:-1]+',"developers")'+s[m.end():]
a='"tiket","id/tiket","en/tiket")'
if a in s and '"developers"' not in s[s.index(a)-400:s.index(a)+len(a)]:
    s=s.replace(a,'"tiket","id/tiket","en/tiket","developers","id/developers","en/developers")',1)
imp='from strings import S,J,PROV_EN'; assert imp in s,"baris import strings tidak ditemukan"
if 'import strings_dev' not in s: s=s.replace(imp,imp+'\nimport strings_dev  # teks halaman /developers',1)
if s!=o: open(p,"w",encoding="utf-8").write(s); print("tools/build.py diperbarui")
else: print("tools/build.py sudah terpasang")
PY
# cap versi (?v=) yang sudah dipakai halaman lain, supaya build tidak mengubah semua halaman
VER=$(grep -o 'css/[a-z-]*\.css?v=[0-9]*' id/index.html 2>/dev/null | head -1 | sed 's/.*v=//')
GWM_VER="$VER" python3 tools/build.py | tail -2
if command -v node >/dev/null 2>&1; then node --test tests/developers.test.mjs 2>&1 | grep -E "^# (pass|fail)" || true; fi
if [ "$GIT" = 1 ]; then
  git diff --name-only | grep -v -E '^(tools/build\.py|js/i18n\.js|robots\.txt)$' | xargs -r git checkout -- || true
  echo "--- perubahan yang tersisa (harus hanya ini):"; git status --short | grep -v __pycache__
fi
echo "Selesai. Lanjut: git add src/developers.html js/developers.js js/developers-core.js tools/strings_dev.py tools/pasang_developers.sh tools/build.py tests/developers.test.mjs tests/developers-browser.cjs js/i18n.js robots.txt developers.html id/developers.html en/developers.html"
