# Halaman statis (detail event, kota, bulan, Jelajah) dibuat ringan, tanpa CSS/JS situs. Skrip ini melengkapinya agar layak dipakai sebagai PWA:
#   1) <head>: link manifest + meta aplikasi iOS/Android + ikon Apple (supaya "Tambah ke Layar Utama" dari halaman ini juga jadi aplikasi, bukan bookmark)
#   2) js/pwa-static.js: navigasi bawah, aktif HANYA di aplikasi terpasang
# Dipanggil otomatis di akhir tools/build.py. Bisa juga dijalankan sendiri: python3 tools/pwa_static.py   (aman diulang)
import os,re,glob
TAG='<script src="{up}js/pwa-static.js" defer></script>'
HEAD=('<link rel="manifest" href="{up}manifest.webmanifest">'
      '<link rel="apple-touch-icon" sizes="180x180" href="{up}assets/apple-touch-icon.png">'
      '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">'
      '<meta name="apple-mobile-web-app-title" content="GoWithDME"><meta name="apple-mobile-web-app-status-bar-style" content="default">')
def run(ROOT=None):
    ROOT=ROOT or os.path.join(os.path.dirname(os.path.abspath(__file__)),"..")
    n=0
    for l in ("id","en"):
        for f in glob.glob(f"{ROOT}/{l}/**/*.html",recursive=True):
            rel=os.path.relpath(f,f"{ROOT}/{l}").replace(os.sep,"/")
            if rel.startswith("a/") or rel.endswith(".body.html"): continue   # a/ = pengalih ke artis.gowithdme.com
            s=open(f,encoding="utf-8").read()
            if "pwa-ui/detect.js" in s or "<main" not in s or 'http-equiv="refresh"' in s or "data-gwm-offline" in s or "</head>" not in s: continue   # halaman utama sudah lengkap lewat src/_head.html
            up="../"*(rel.count("/")+1)
            add=""
            if 'rel="manifest"' not in s: add+=HEAD.format(up=up)
            if "pwa-static.js" not in s: add+=TAG.format(up=up)
            if not add: continue
            open(f,"w",encoding="utf-8").write(s.replace("</head>",add+"</head>",1)); n+=1
    return n
if __name__=="__main__": print("halaman statis diperbarui:",run())
