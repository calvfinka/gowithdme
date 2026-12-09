import os, sys, json, tempfile, shutil
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools"))
import seo_id
B = "https://gowithdme.com"
FOOT = ('<footer class="sf" role="contentinfo"><div class="sf-in"><ul>%s<li><a href="../bantuan">FAQ</a></li><li><a href="../bantuan#kontak">Kontak</a></li>'
        '<li><a href="../privacy">P</a></li><li><a href="../terms">T</a></li><li><a href="https://docs.gowithdme.com/hak-cipta/kepemilikan/">HC</a></li>'
        '<li><a href="https://www.instagram.com/gowithdme">IG</a></li></ul></div></footer>')
def page(title, desc, canon, ctx="", nav="", body=""):
    c = f'<link rel="canonical" href="{canon}">' if canon else ""
    return (f'<!DOCTYPE html><html lang="id"><head><title>{title}</title><meta name="description" content="{desc}">{c}'
            f'<meta property="og:title" content="{title.replace(" | GoWithDME","")}"></head><body><nav>{nav}</nav>{body}{FOOT % ctx}</body></html>')
d = tempfile.mkdtemp()
try:
    for p in ("id/kota", "id/bulan", "id/e", "en"): os.makedirs(f"{d}/{p}")
    open(f"{d}/id/index.html", "w").write('<a href="jelajah">j</a><a href="kota/jakarta">k</a><a href="e/a">a</a><a href="e/b">b</a>')
    open(f"{d}/id/bantuan.html", "w").write("x"); open(f"{d}/id/privacy.html", "w").write("x"); open(f"{d}/id/terms.html", "w").write("x")
    open(f"{d}/id/jelajah.html", "w").write(page("Jelajah | GoWithDME", "Hub", f"{B}/id/jelajah", body='<a href="kota/jakarta">j</a>'))
    # kota Jakarta: footer membocorkan kota lain -> harus dilaporkan
    open(f"{d}/id/kota/jakarta.html", "w").write(page("Jakarta | GoWithDME", "Event Jakarta", f"{B}/id/kota/jakarta", ctx='<li><a href="../kota/bandung">B</a></li>', body='<a href="../e/a">a</a>'))
    # dua event dengan judul+deskripsi sama, canonical salah / hilang
    ld = '<script type="application/ld+json">{"@type":"Event","startDate":"2026-12-24","location":{"name":"GBK"}}</script>'
    open(f"{d}/id/e/a.html", "w").write(page("Festival X | GoWithDME", "Sama persis", f"{B}/id/e/a", nav='<a href="../kota/jakarta">Jakarta</a>', ctx='<li><a href="../kota/jakarta">J</a></li>'))
    open(f"{d}/id/e/b.html", "w").write(page("Festival X | GoWithDME", "Sama persis", "", nav='<a href="../kota/jakarta">Jakarta</a>', ctx='<li><a href="../kota/jakarta">J</a></li>', body=ld))
    # pesan berfooter
    open(f"{d}/id/pesan.html", "w").write("<html><body><main></main>" + FOOT % "" + "</body></html>")
    r = seo_id.run(d, B, fix=True)
    r2 = seo_id.run(d, B, fix=False)
    tb = open(f"{d}/id/e/b.html").read()
    out = {"fixed": len(r["diperbaiki"]), "issues_before": r["masalah"], "issues_after": r2["masalah"], "b_title": tb.split("<title>")[1].split("</title>")[0],
           "b_canon": f'href="{B}/id/e/b"' in tb, "pesan_footer": "<footer" in open(f"{d}/id/pesan.html").read(), "orphans": r2["yatim"]}
    print(json.dumps(out, ensure_ascii=False))
finally:
    shutil.rmtree(d)
