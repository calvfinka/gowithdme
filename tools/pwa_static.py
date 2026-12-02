# Pasang navigasi aplikasi (js/pwa-static.js) ke halaman statis: detail event, kota, bulan, Jelajah.
# Dipanggil otomatis di akhir tools/build.py. Bisa juga dijalankan sendiri: python3 tools/pwa_static.py   (aman diulang)
import os,re,glob
TAG='<script src="{up}js/pwa-static.js" defer></script>'
def run(ROOT=None):
    ROOT=ROOT or os.path.join(os.path.dirname(os.path.abspath(__file__)),"..")
    n=0
    for l in ("id","en"):
        for f in glob.glob(f"{ROOT}/{l}/**/*.html",recursive=True):
            rel=os.path.relpath(f,f"{ROOT}/{l}").replace(os.sep,"/")
            if rel.startswith("a/") or rel.endswith(".body.html"): continue   # a/ = pengalih ke artis.gowithdme.com
            s=open(f,encoding="utf-8").read()
            if "pwa-ui/detect.js" in s or "pwa-static.js" in s or "<main" not in s or 'http-equiv="refresh"' in s or "data-gwm-offline" in s: continue
            if "</head>" not in s: continue
            up="../"*(rel.count("/")+1)
            open(f,"w",encoding="utf-8").write(s.replace("</head>",TAG.format(up=up)+"</head>",1)); n+=1
    return n
if __name__=="__main__": print("halaman statis diperbarui:",run())
