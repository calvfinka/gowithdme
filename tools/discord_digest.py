#!/usr/bin/env python3
"""Digest mingguan event terdekat ke Discord (dipanggil dari .github/workflows/digest-mingguan.yml).

Pakai:  python3 tools/discord_digest.py [data/events.json]
Env:    DISCORD_WEBHOOK_DIGEST  URL webhook channel tujuan (GitHub Secret, JANGAN di repo, chat, atau log).
        DIGEST_DAYS             jendela hari ke depan (default 14).
        DRY=1                   cetak isi pesan saja, tidak mengirim.

Aturan: hanya event published yang mulai dari hari ini (WIB) sampai N hari ke depan, atau yang sedang berlangsung;
satu pesan, maks 10 baris; judul Inggris bila ada (title_en); tanpa secret -> dilewati; kegagalan tidak menggagalkan workflow.
"""
import json, os, sys, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

BASE = "https://gowithdme.com"
MAX = 10
MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]

def load(p):
    with open(p, encoding="utf-8") as f:
        d = json.load(f)
    return d if isinstance(d, list) else d.get("events", [])

def short(iso):
    y, m, d = iso[:10].split("-")
    return f"{int(d)} {MON[int(m)-1]}"

def line(e):
    a = (e.get("event_date") or "")[:10]
    b = (e.get("end_date") or "")[:10]
    when = short(a) if not b or b == a else f"{short(a)}–{short(b)}"
    title = (e.get("title_en") or e.get("title") or "").strip().replace("[", "(").replace("]", ")")[:80]
    place = str(e.get("venue") or "").split(",")[0].strip()[:40]
    price = str(e.get("price_label") or "").strip()[:20]
    tail = " · ".join(x for x in (place, price) if x)
    return f"**{when}** · [{title}]({BASE}/en/e/{e['slug']})" + (f"\n{tail}" if tail else "")

def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "data/events.json"
    hook = os.environ.get("DISCORD_WEBHOOK_DIGEST", "").strip()
    dry = os.environ.get("DRY") == "1"
    if not hook and not dry:
        print("digest: DISCORD_WEBHOOK_DIGEST belum diisi, dilewati"); return 0
    days = int(os.environ.get("DIGEST_DAYS", "14") or 14)
    now = datetime.now(timezone.utc) + timedelta(hours=7)  # WIB
    today, until = now.date().isoformat(), (now + timedelta(days=days)).date().isoformat()
    ev = []
    for e in load(path):
        if not e.get("slug") or e.get("status") != "published": continue
        a = (e.get("event_date") or "")[:10]
        b = (e.get("end_date") or a)[:10]
        if a and b >= today and a <= until:
            ev.append(e)
    if not ev:
        print("digest: tidak ada event dalam jendela, dilewati"); return 0
    ev.sort(key=lambda e: (e.get("event_date") or "", e.get("slug")))
    show, extra = ev[:MAX], max(0, len(ev) - MAX)
    desc = "\n\n".join(line(e) for e in show)
    if extra: desc += f"\n\n…and {extra} more on [gowithdme.com]({BASE}/en/)"
    payload = {"username": "GoWithDME Weekly", "allowed_mentions": {"parse": []},
               "content": f"📅 **Coming up on GoWithDME**: {len(ev)} event{'s' if len(ev) != 1 else ''} in the next {days} days",
               "embeds": [{"description": desc[:4000], "color": 0x0E5A46,
                           "footer": {"text": "Looking for company? Post an invite on gowithdme.com"}}]}
    if dry:
        print(json.dumps(payload, ensure_ascii=False, indent=2)); return 0
    req = urllib.request.Request(hook, data=json.dumps(payload).encode("utf-8"), method="POST",
        headers={"Content-Type": "application/json", "User-Agent": "GoWithDME-Digest/1.0 (+https://gowithdme.com)"})
    try:
        urllib.request.urlopen(req, timeout=20).read()
        print(f"digest: terkirim {len(show)} event")
    except (urllib.error.URLError, OSError) as ex:
        print("digest: gagal kirim (diabaikan):", type(ex).__name__)  # jangan cetak URL
    return 0

if __name__ == "__main__":
    sys.exit(main())
