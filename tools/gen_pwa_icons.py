# Buat semua ikon PWA + splash screen iOS dari SATU logo sumber: assets/brand/gowithdme-logo-source-1024.png
#   (logo lengkap: kotak hijau berlogo G + tulisan GoWithDME, latar putih, 1024x1024)
# Jalankan: python3 tools/gen_pwa_icons.py        (aman diulang; butuh Pillow + numpy)
# Keluaran:
#   assets/icon-192.png, icon-512.png            ikon "any"  (sudut membulat, transparan di luar)
#   assets/icon-maskable-512.png                 ikon "maskable" (penuh, tanpa sudut; G di dalam safe zone 40%)
#   assets/apple-touch-icon.png                  180x180 penuh & tanpa transparansi (iOS membulatkan sendiri)
#   assets/favicon-32.png, assets/favicon.ico    tab browser
#   assets/splash/ios-<lebar>x<tinggi>.png       layar pembuka iOS (dipakai <link rel=apple-touch-startup-image>)
#   src/_pwa_meta.html                           potongan <head> (ikon Apple, meta aplikasi iOS, daftar splash) - dipakai src/_head.html
import os, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = f"{ROOT}/assets/brand/gowithdme-logo-source-1024.png"
GREEN = (14, 90, 70)      # #0E5A46  warna brand (diukur dari logo)
ORANGE = (228, 80, 26)    # #E4501A
MARK = (311, 244, 713, 646)    # kotak logo di dalam kanvas 1024 (402x402)
INSET = 30                      # buang tepi kotak (sudut membulat + antialias putih), sisakan G + hijau rata
WORD = (170, 676, 852, 790)     # tulisan "GoWithDME"
SPLIT_X = 600                   # x batas "GoWith" (hitam) | "DME" (oranye)
RADIUS = 0.24                   # radius sudut logo asli (relatif ke sisi)
GLYPH_R = 0.33                  # jari-jari G = 33% sisi ikon (zona aman maskable = 40%)

src = Image.open(SRC).convert("RGB")
if src.size != (1024, 1024): sys.exit("logo sumber harus 1024x1024")

def glyph_tile():
    """Potongan G + latar hijau rata (tanpa sudut), 342x342 px dari logo asli."""
    return src.crop((MARK[0] + INSET, MARK[1] + INSET, MARK[2] - INSET, MARK[3] - INSET))

def full_bleed(size):
    """Ikon persegi penuh: latar hijau rata + G pada skala logo asli."""
    k = size / (MARK[2] - MARK[0])           # 1 px logo -> k px ikon (G jadi ~33% sisi)
    t = glyph_tile(); n = round(t.width * k)
    t = t.resize((n, n), Image.LANCZOS)
    c = Image.new("RGB", (size, size), GREEN)
    c.paste(t, ((size - n) // 2, (size - n) // 2))
    return c

def rounded(img, ss=4):
    """Sudut membulat dengan tepi halus (dibuat di resolusi 4x lalu dikecilkan)."""
    s = img.width
    m = Image.new("L", (s * ss, s * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, s * ss - 1, s * ss - 1), radius=RADIUS * s * ss, fill=255)
    m = m.resize((s, s), Image.LANCZOS)
    o = img.convert("RGBA"); o.putalpha(m)
    return o

def wordmark():
    """Tulisan GoWithDME dari logo, dipisah dari latar putih; 'GoWith' jadi putih, 'DME' tetap oranye (utk latar hijau)."""
    a = np.asarray(src.crop(WORD)).astype(float)
    h, w, _ = a.shape
    out = np.zeros((h, w, 4), dtype=np.uint8)
    sx = SPLIT_X - WORD[0]
    # GoWith: hitam di atas putih -> alpha = 1 - kecerahan
    al = 1 - a[:, :sx].min(axis=2) / 255.0
    out[:, :sx, :3] = 255; out[:, :sx, 3] = np.clip(al * 255, 0, 255)
    # DME: oranye di atas putih -> alpha dari kanal biru (putih=255, oranye=26)
    al = (255 - a[:, sx:, 2]) / (255 - ORANGE[2])
    out[:, sx:, :3] = ORANGE; out[:, sx:, 3] = np.clip(al * 255, 0, 255)
    im = Image.fromarray(out, "RGBA")
    bb = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    return im.crop(bb)

def save(img, path, **kw):
    img.save(path, optimize=True, **kw); print(f"  {os.path.relpath(path, ROOT):42s} {img.size[0]}x{img.size[1]}  {os.path.getsize(path)//1024 or 1} KB")

print("Ikon:")
m512 = full_bleed(512)
save(rounded(m512), f"{ROOT}/assets/icon-512.png")
save(rounded(m512.resize((192, 192), Image.LANCZOS), ss=8), f"{ROOT}/assets/icon-192.png")
save(m512, f"{ROOT}/assets/icon-maskable-512.png")
save(m512.resize((180, 180), Image.LANCZOS), f"{ROOT}/assets/apple-touch-icon.png")
f32 = rounded(m512.resize((64, 64), Image.LANCZOS), ss=8).resize((32, 32), Image.LANCZOS)
save(f32, f"{ROOT}/assets/favicon-32.png")
rounded(m512.resize((256, 256), Image.LANCZOS), ss=4).save(f"{ROOT}/assets/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print("  assets/favicon.ico                         16/32/48")

# ---- splash iOS: latar hijau + logo lengkap (G + tulisan) di tengah ----
# (lebar css, tinggi css, rasio piksel)  -> media query harus PERSIS sama dengan layar perangkat
DEVICES = [
    (440, 956, 3), (402, 874, 3), (430, 932, 3), (393, 852, 3), (390, 844, 3), (428, 926, 3),
    (414, 896, 3), (414, 896, 2), (375, 812, 3), (414, 736, 3), (375, 667, 2), (320, 568, 2),
    (1024, 1366, 2), (834, 1210, 2), (834, 1194, 2), (820, 1180, 2), (810, 1080, 2), (834, 1112, 2), (744, 1133, 2), (768, 1024, 2),
]
wm = wordmark()
tile = glyph_tile()
os.makedirs(f"{ROOT}/assets/splash", exist_ok=True)
for f in os.listdir(f"{ROOT}/assets/splash"):
    if f.endswith(".png"): os.remove(f"{ROOT}/assets/splash/{f}")
print("Splash iOS:")
manifest = []
for cw, ch, r in DEVICES:
    W, H = cw * r, ch * r
    cv = Image.new("RGB", (W, H), GREEN)
    k = (0.5 * min(W, H)) / wm.width * 1.0           # lebar tulisan = 50% sisi pendek layar
    # G pada skala logo asli; tulisan di bawahnya dengan jarak seperti di logo asli
    gk = k                                            # 1 px logo asli -> gk px
    gt = tile.resize((round(tile.width * gk), round(tile.height * gk)), Image.LANCZOS)
    w2 = wm.resize((round(wm.width * k), round(wm.height * k)), Image.LANCZOS)
    gap = round((690 - MARK[3] + INSET) * gk * 0.55)  # jarak G -> tulisan (dirapatkan sedikit)
    total = gt.height + gap + w2.height
    top = round(H * 0.46 - total / 2)
    cv.paste(gt, ((W - gt.width) // 2, top))
    cv.paste(w2, ((W - w2.width) // 2, top + gt.height + gap), w2)
    name = f"ios-{W}x{H}.png"
    save(cv, f"{ROOT}/assets/splash/{name}")
    manifest.append((cw, ch, r, name))

# ---- src/_pwa_meta.html: dibuat dari daftar perangkat di atas, jadi media query selalu cocok dengan berkas splash ----
def meta_block():
    L = [
        '<link rel="apple-touch-icon" sizes="180x180" href="../assets/apple-touch-icon.png">',
        '<meta name="mobile-web-app-capable" content="yes">',
        '<meta name="apple-mobile-web-app-capable" content="yes">',
        '<meta name="apple-mobile-web-app-title" content="GoWithDME">',
        '<meta name="apple-mobile-web-app-status-bar-style" content="default">',
    ]
    for cw, ch, r, name in manifest:
        L.append(f'<link rel="apple-touch-startup-image" href="../assets/splash/{name}" media="(device-width:{cw}px) and (device-height:{ch}px) and (-webkit-device-pixel-ratio:{r}) and (orientation:portrait)">')
    return "\n".join(L) + "\n"
open(f"{ROOT}/src/_pwa_meta.html", "w", encoding="utf-8").write(meta_block())
print("  src/_pwa_meta.html")
