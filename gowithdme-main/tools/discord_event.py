#!/usr/bin/env python3
"""Kirim notifikasi event BARU ke Discord (dipanggil dari .github/workflows/sinkron.yml).

Pakai:  python3 tools/discord_event.py <events_sebelum.json> <events_sesudah.json>
Env:    DISCORD_WEBHOOK_EVENTS  URL webhook Discord (simpan sebagai GitHub Secret, JANGAN di repo).
        DRY=1                   cetak isi pesan saja, tidak mengirim.

Aturan: hanya event berstatus published yang slug-nya belum ada di berkas sebelumnya dan belum lewat;
maks 5 per jalan; tanpa secret atau tanpa berkas sebelumnya -> dilewati; kegagalan tidak menggagalkan sinkron.
"""
import json, os, sys, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

BASE = "https://gowithdme.com"
MAX = 5
MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]

def load(p):
    with open(p, encoding="utf-8") as f:
        d = json.load(f)
    return d if isinstance(d, list) else d.get("events", [])

def fmt(d):
    y, m, dd = d[:10].split("-")
    return f"{int(dd)} {MON[int(m)-1]} {y}"

def when(e):
    a, b = e.get("event_date"), e.get("end_date")
    if not a: return ""
    return fmt(a) if not b or b[:10] == a[:10] else f"{fmt(a)} – {fmt(b)}"

def embed(e):
    title = (e.get("title_en") or e.get("title") or "").strip()[:250]
    lines = []
    w = when(e)
    if w: lines.append("📅 " + w)
    venue, city = str(e.get("venue") or "").strip(), str(e.get("city") or "").strip()
    place = venue if (not city or city.lower() in venue.lower()) else ", ".join(x for x in (venue, city) if x)
    if place: lines.append("📍 " + str(place))
    if e.get("price_label"): lines.append("🎟 " + str(e["price_label"]).strip())
    return {"title": title, "url": f"{BASE}/en/e/{e['slug']}",
            "description": "\n".join(lines)[:1500], "color": 0x0E5A46}

def main():
    if len(sys.argv) != 3:
        print("pakai: discord_event.py <sebelum.json> <sesudah.json>"); return 0
    before_p, after_p = sys.argv[1], sys.argv[2]
    if not os.path.exists(before_p):
        print("discord: tidak ada berkas sebelum, dilewati (hindari banjir pesan)"); return 0
    hook = os.environ.get("DISCORD_WEBHOOK_EVENTS", "").strip()
    dry = os.environ.get("DRY") == "1"
    if not hook and not dry:
        print("discord: DISCORD_WEBHOOK_EVENTS belum diisi, dilewati"); return 0
    old = {e.get("slug") for e in load(before_p)}
    today = (datetime.now(timezone.utc) + timedelta(hours=7)).date().isoformat()  # tanggal WIB
    new = [e for e in load(after_p)
           if e.get("slug") and e["slug"] not in old and e.get("status") == "published"
           and ((e.get("end_date") or e.get("event_date") or "9999")[:10] >= today)]
    if not new:
        print("discord: tidak ada event baru"); return 0
    new.sort(key=lambda e: e.get("event_date") or "")
    show, extra = new[:MAX], max(0, len(new) - MAX)
    content = f"🆕 {len(new)} new event{'s' if len(new) > 1 else ''} on GoWithDME"
    if extra: content += f" (showing {MAX}, +{extra} more on the site)"
    payload = {"username": "GoWithDME Events", "content": content, "embeds": [embed(e) for e in show]}
    if dry:
        print(json.dumps(payload, ensure_ascii=False, indent=2)); return 0
    req = urllib.request.Request(hook, data=json.dumps(payload).encode("utf-8"), method="POST",
        headers={"Content-Type": "application/json", "User-Agent": "GoWithDME-Events/1.0 (+https://gowithdme.com)"})
    try:
        urllib.request.urlopen(req, timeout=20).read()
        print(f"discord: terkirim {len(show)} event")
    except (urllib.error.URLError, OSError) as ex:
        print("discord: gagal kirim (diabaikan):", type(ex).__name__)  # jangan cetak URL
    return 0

if __name__ == "__main__":
    sys.exit(main())
