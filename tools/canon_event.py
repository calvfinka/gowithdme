# Canonical + hreflang untuk event?e=slug -> halaman statis /e/slug. Dipanggil di akhir build.py.
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = "https://gowithdme.com"
slugs = sorted(set.intersection(*[{f[:-5] for f in os.listdir(f"{ROOT}/{l}/e") if f.endswith(".html")} for l in ("id", "en")]))
TAG = re.compile(r'<link rel="canonical"[^>]*>|<link rel="alternate" hreflang="[^"]*"[^>]*>|<script id="canon-event">.*?</script>', re.S)
# hanya halaman lama /event; halaman baru (event-terdekat, konser-festival) memakai canonical statis di HTML
for l, fn, dflt in [(l, fn, dflt) for l in ("id", "en") for fn, dflt in (("event", "event-terdekat"),)]:
    path = f"{ROOT}/{l}/{fn}.html"
    h = open(path, encoding="utf-8").read()
    js = ('<script id="canon-event">(function(){var S=' + json.dumps(slugs, separators=(",", ":")) +
          ',e=new URLSearchParams(location.search).get("e"),p=S.indexOf(e)>-1?"e/"+e:"' + dflt + '";'
          'function add(r,u,x){var n=document.createElement("link");n.rel=r;if(x)n.hreflang=x;'
          'n.href="' + B + '/"+u;document.head.appendChild(n)}'
          'add("canonical","' + l + '/"+p);add("alternate","id/"+p,"id");add("alternate","en/"+p,"en");'
          'add("alternate","id/"+p,"x-default")})()</script>')
    m = TAG.search(h)
    if not m: raise SystemExit("canonical tidak ditemukan di " + path)
    h = h[:m.start()] + "\0" + h[m.start():]
    h = TAG.sub("", h).replace("\0", js)
    open(path, "w", encoding="utf-8").write(h)
print("canon_event:", len(slugs), "slug")
