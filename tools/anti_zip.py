#!/usr/bin/env python3
"""Penjaga repo GoWithDME: buang arsip (zip dll.) dan laporkan berkas duplikat.

Pakai:
  python3 tools/anti_zip.py            # lapor saja (aman)
  python3 tools/anti_zip.py --fix      # hapus arsip dari pohon kerja + git index
  python3 tools/anti_zip.py --check    # exit 1 bila ada arsip (untuk CI / pre-commit)

Yang DIHAPUS otomatis (--fix): hanya arsip: .zip .rar .7z .tar .tgz .gz .bz2 .xz
Yang HANYA DILAPORKAN: berkas isi-identik (hash sama) dan nama bergaya salinan ("x (1).html", "x copy.html").
Tidak menyentuh: .git, node_modules, android-app/ (aset build), dan daftar di .antizip-izin (opsional, satu pola per baris).
Tidak mengubah isi situs, hanya membuang berkas yang bukan bagian situs.
"""
import fnmatch, hashlib, os, re, subprocess, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ARSIP = (".zip", ".rar", ".7z", ".tar", ".tgz", ".gz", ".bz2", ".xz")
LEWATI = {".git", "node_modules", "android-app", "__pycache__", ".og-cache"}
# Pasangan duplikat yang memang dihasilkan build.py dari src/ -> id/ en/ (jangan dilaporkan sebagai masalah).
BUILD_SALINAN = re.compile(r"^(src/[^/]+\.body\.html|id/[^/]+\.body\.html|en/[^/]+\.body\.html|template\.html|id/template\.html)$")
GAYA_SALINAN = re.compile(r"(\s\(\d+\)|[-_ ]copy( \d+)?|[-_ ]salinan|\.bak|\.orig|~)(\.[A-Za-z0-9]+)?$", re.I)
MIN_UKURAN = 1024  # abaikan berkas kecil saat cek hash

FIX, CHECK = "--fix" in sys.argv, "--check" in sys.argv


def izin():
    p = os.path.join(ROOT, ".antizip-izin")
    if not os.path.isfile(p):
        return []
    return [l.strip() for l in open(p, encoding="utf-8") if l.strip() and not l.startswith("#")]


IZIN = izin()


def boleh(rel):
    return any(fnmatch.fnmatch(rel, pat) or fnmatch.fnmatch(os.path.basename(rel), pat) for pat in IZIN)


def semua():
    for dp, dn, fn in os.walk(ROOT):
        dn[:] = [d for d in dn if d not in LEWATI]
        for f in fn:
            p = os.path.join(dp, f)
            yield os.path.relpath(p, ROOT).replace(os.sep, "/"), p


def sha(p):
    h = hashlib.sha1()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


arsip, hash_map, salinan = [], {}, []
for rel, p in semua():
    if boleh(rel):
        continue
    if rel.lower().endswith(ARSIP):
        arsip.append((rel, p))
        continue
    if GAYA_SALINAN.search(os.path.splitext(rel)[0] + os.path.splitext(rel)[1]) and not rel.startswith(("assets/", "og/")):
        salinan.append(rel)
    try:
        if os.path.getsize(p) >= MIN_UKURAN and not BUILD_SALINAN.match(rel):
            hash_map.setdefault(sha(p), []).append(rel)
    except OSError:
        pass

dup = [v for v in hash_map.values() if len(v) > 1]
total_arsip = sum(os.path.getsize(p) for _, p in arsip)

print(f"anti_zip: {len(arsip)} arsip ({total_arsip/1e6:.2f} MB), {len(dup)} grup berkas identik, {len(salinan)} nama bergaya salinan.")
for rel, p in arsip:
    print(("HAPUS  " if FIX else "ARSIP  ") + rel + f"  ({os.path.getsize(p)/1e6:.2f} MB)")
for g in dup:
    print("SAMA   " + "  =  ".join(g))
for s in salinan:
    print("SALINAN? " + s)

if FIX:
    for rel, p in arsip:
        r = subprocess.run(["git", "-C", ROOT, "rm", "-f", "-q", "--ignore-unmatch", "--", rel], capture_output=True)
        if os.path.exists(p):
            os.remove(p)
    if arsip:
        print("anti_zip: arsip dibuang. Riwayat git lama tetap menyimpan blob-nya (lihat catatan pembersihan riwayat).")
if CHECK and arsip:
    print("anti_zip: GAGAL, ada arsip di repo. Jalankan: python3 tools/anti_zip.py --fix")
    sys.exit(1)
