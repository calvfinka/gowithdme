#!/usr/bin/env python3
"""Buat SQL pengisi tabel api_mountains dari js/gunung-data.js (hanya MEMBACA). Hasil: supabase/api_gunung_data.sql.
  python3 tools/gen_api_gunung_sql.py          # tulis
  python3 tools/gen_api_gunung_sql.py --check  # keluar 1 bila berkas belum sesuai
Slug dibuat dari nama (huruf kecil, tanda hubung); bentrok diberi akhiran -2, -3. mdpl 0 = belum diisi -> null."""
import os, re, sys, unicodedata
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "js", "gunung-data.js")
OUT = os.path.join(ROOT, "supabase", "api_gunung_data.sql")

def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

def q(s):
    return "'" + s.replace("'", "''") + "'"

def build():
    txt = open(SRC, encoding="utf-8").read()
    rows = re.findall(r'\[\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*(\d+)\s*\]', txt)
    seen, vals = {}, []
    for name, prov, m in rows:
        s = slugify(name)
        seen[s] = seen.get(s, 0) + 1
        if seen[s] > 1:
            s = f"{s}-{seen[s]}"
        vals.append(f"  ({q(s)}, {q(name)}, {q(prov)}, {int(m) or 'null'})")
    head = "-- DIBUAT OTOMATIS oleh tools/gen_api_gunung_sql.py dari js/gunung-data.js. Jangan edit tangan. Aman diulang.\n"
    body = ("insert into api_mountains(slug, name, province, altitude_mdpl) values\n" + ",\n".join(vals) +
            "\non conflict (slug) do update set name=excluded.name, province=excluded.province, altitude_mdpl=excluded.altitude_mdpl;\n")
    return head + body, len(vals)

if __name__ == "__main__":
    out, n = build()
    if "--check" in sys.argv:
        cur = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
        sys.exit(0 if cur == out else 1)
    open(OUT, "w", encoding="utf-8").write(out)
    print(f"{n} gunung -> supabase/api_gunung_data.sql")
