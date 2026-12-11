#!/usr/bin/env python3
"""API Event publik, Tahap 0: baca-saja, tanpa kunci.

Membuat berkas JSON statis di api/v1/ dari data/events.json (data yang sudah publik).
data/events.json hanya DIBACA, tidak pernah diubah.

  python3 tools/gen_api.py           # buat/perbarui api/v1/
  python3 tools/gen_api.py --check   # tidak menulis; keluar 1 bila api/v1/ belum sesuai data

Hasil (deterministik: tanpa jam sistem, jadi tidak membuat commit baru bila data tidak berubah):
  api/v1/index.json            ringkasan, daftar endpoint, aturan atribusi
  api/v1/events.json           semua event terbit
  api/v1/events/<slug>.json    satu event

Yang SENGAJA tidak dibuka: poster (hak cipta penyelenggara dan menjaga kuota Supabase), kontak WhatsApp,
catatan afiliasi, skor sorotan, sumber IG, dan event komunitas buatan pengguna.
"""
import hashlib
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "events.json")
OUT = os.path.join(ROOT, "api", "v1")
SITE = "https://gowithdme.com"
DOCS = "https://docs.gowithdme.com/developer/api-event/"

# Hanya kolom di daftar ini yang keluar. Menambah kolom baru = keputusan sadar, bukan otomatis.
FIELDS = [
    "id", "slug", "title", "title_en", "category", "genre", "city", "venue",
    "event_date", "end_date", "price_label", "description", "description_en",
    "lineup", "organizer", "ticket_url", "mountain", "altitude_mdpl", "difficulty", "duration",
]

ATTRIBUTION = {
    "required": True,
    "text": "Sumber data: GoWithDME (gowithdme.com)",
    "text_en": "Data source: GoWithDME (gowithdme.com)",
    "url": SITE,
    "how": "Tampilkan teks ini dan tautan ke gowithdme.com di aplikasi atau situsmu. "
           "Bila menampilkan sebuah event, tautkan juga ke field url event itu.",
}


def dumps(obj, pretty=False):
    if pretty:
        return json.dumps(obj, ensure_ascii=False, indent=2) + "\n"
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n"


def public_event(e):
    o = {k: e.get(k) for k in FIELDS}
    o["url"] = f"{SITE}/id/e/{e['slug']}"
    o["url_en"] = f"{SITE}/en/e/{e['slug']}"
    return o


def build():
    with open(SRC, encoding="utf-8") as f:
        raw = json.load(f)
    rows = [e for e in raw if e.get("status") == "published" and not e.get("is_community") and e.get("slug")]
    rows.sort(key=lambda e: (e.get("event_date") or "", e["slug"]))
    events = [public_event(e) for e in rows]

    digest = hashlib.sha1(dumps(events).encode("utf-8")).hexdigest()[:12]
    updated = max((e.get("published_at") or e.get("created_at") or "" for e in rows), default="")
    cats = {}
    for e in events:
        cats[e["category"]] = cats.get(e["category"], 0) + 1

    meta = {
        "api_version": "v1",
        "source": "GoWithDME",
        "attribution": ATTRIBUTION,
        "terms": DOCS,
        "count": len(events),
        "data_updated_at": updated,
        "data_hash": digest,
    }
    files = {}
    files["index.json"] = dumps({
        "meta": meta,
        "endpoints": {
            "events": f"{SITE}/api/v1/events.json",
            "event": f"{SITE}/api/v1/events/{{slug}}.json",
        },
        "categories": dict(sorted(cats.items())),
    }, pretty=True)
    files["events.json"] = dumps({"meta": meta, "data": events})
    for ev in events:
        files[f"events/{ev['slug']}.json"] = dumps({"meta": {**meta, "count": 1}, "data": ev}, pretty=True)
    return files


def existing_event_files():
    d = os.path.join(OUT, "events")
    if not os.path.isdir(d):
        return set()
    return {f"events/{n}" for n in os.listdir(d) if n.endswith(".json")}


def main():
    check = "--check" in sys.argv
    files = build()
    stale = existing_event_files() - set(files)
    problems = []
    for rel, text in files.items():
        path = os.path.join(OUT, rel)
        old = None
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                old = f.read()
        if old != text:
            problems.append(rel)
            if not check:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, "w", encoding="utf-8", newline="\n") as f:
                    f.write(text)
    for rel in sorted(stale):
        problems.append(rel + " (usang)")
        if not check:
            os.remove(os.path.join(OUT, rel))
    n = len(files) - 2
    if check:
        if problems:
            print(f"api/v1 belum sesuai data ({len(problems)} berkas). Jalankan: python3 tools/gen_api.py")
            sys.exit(1)
        print(f"api/v1 sesuai data ({n} event).")
    else:
        print(f"api/v1: {n} event, {len(problems)} berkas ditulis/dibuang.")


if __name__ == "__main__":
    main()
