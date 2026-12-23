# Salin poster dari Supabase ke assets/posters/ (diunduh sekali saja), supaya pengunjung dan bot tidak menguras egress.
import os, re, json, urllib.request
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
EV = os.path.join(ROOT, "data", "events.json")
POLA = re.compile(r"https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/posters/([A-Za-z0-9._-]+\.(?:jpe?g|png|webp))$", re.I)
os.makedirs(os.path.join(ROOT, "assets", "posters"), exist_ok=True)
events = json.load(open(EV, encoding="utf-8"))
baru = gagal = 0
for e in events:
    m = POLA.match(e.get("poster_url") or "")
    if not m:
        continue
    rel = "assets/posters/" + m.group(1)
    tujuan = os.path.join(ROOT, rel)
    if not os.path.exists(tujuan):
        try:
            data = urllib.request.urlopen(e["poster_url"], timeout=30).read(8_000_000)
            open(tujuan, "wb").write(data)
            baru += 1
        except Exception as x:
            gagal += 1
            print("gagal:", m.group(1), x)
            continue
    e["poster_url"] = rel
json.dump(events, open(EV, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("cermin_poster: %d baru, %d gagal" % (baru, gagal))
