"""OG image 1200x630 khusus halaman Paling Sering Manggung (assets/og-paling-sering-manggung[-en].jpg).

Isi: judul besar "PALING SERING MANGGUNG MINGGU INI", 3 artis teratas minggu ini (Senin-Minggu, WIB) dengan jumlah event
dan kota, logo kecil di pojok. Dibuat ulang tiap build (workflow Sinkron konten jalan harian + tiap event terbit), jadi
selalu mengikuti data terbaru. Tanpa Pillow, build tetap jalan dan memakai gambar lama.
Dipanggil dari build.py:  import gen_og_psm; gen_og_psm.build(ARTISTS, ROOT, _NOW)
"""
import os, datetime as dt
import gen_og

W, H = 1200, 630
T = {"id": ("PALING SERING", "MANGGUNG MINGGU INI", "event", "kota", "gowithdme.com/id/paling-sering-manggung", ""),
     "en": ("MOST FREQUENT", "PERFORMERS THIS WEEK", "events", "cities", "gowithdme.com/en/paling-sering-manggung", "-en")}


def top3(ARTISTS, today):
    d = dt.date.fromisoformat(today)
    ws = d - dt.timedelta(days=d.weekday()); we = ws + dt.timedelta(days=6)
    def rank(ok):
        rows = []
        for a in ARTISTS.values():
            ev = [e for e in a["events"] if ok(e)]
            if ev:
                rows.append((a["name"], len(ev), len({e.get("city") for e in ev if e.get("city")})))
        rows.sort(key=lambda r: (-r[1], -r[2], r[0].lower()))
        return rows
    wk = rank(lambda e: e["event_date"][:10] <= we.isoformat() and (e.get("end_date") or e["event_date"])[:10] >= ws.isoformat())
    if len(wk) < 3:   # pekan sepi: lengkapi dari event aktif supaya kartu tidak kosong
        have = {r[0] for r in wk}
        wk += [r for r in rank(lambda e: (e.get("end_date") or e["event_date"])[:10] >= today) if r[0] not in have]
    return wk[:3]


def _fit(draw, text, font_fn, size, maxw):
    while size > 20:
        f = font_fn(size)
        if draw.textlength(text, font=f) <= maxw:
            return f
        size -= 2
    return font_fn(20)


def build(ARTISTS, root, today):
    try:
        from PIL import Image, ImageDraw, ImageFont
    except Exception:
        print("gen_og_psm: Pillow tidak ada, dilewati"); return False
    rows = top3(ARTISTS, today)
    bold = lambda s: gen_og._font(ImageFont, root, ["PlusJakartaSans-ExtraBold.ttf", "Inter-Bold.otf", "DejaVuSans-Bold.ttf"], s)
    reg = lambda s: gen_og._font(ImageFont, root, ["PlusJakartaSans-Medium.ttf", "Inter-Medium.otf", "DejaVuSans.ttf"], s)
    logo = None
    try:
        logo = Image.open(os.path.join(root, "assets/icon-192.png")).convert("RGBA").resize((72, 72), Image.LANCZOS)
    except Exception:
        pass
    for l, (t1, t2, u_ev, u_ct, url, suf) in T.items():
        im = Image.new("RGB", (W, H), (11, 74, 58)); px = im.load()
        for y in range(H):               # gradasi hijau brand
            for x in range(0, W, 4):
                k = (x / W * .5 + y / H * .5)
                c = (int(11 + 3 * k), int(74 + 16 * k), int(58 + 12 * k))
                for i in range(4): px[x + i, y] = c
        g = ImageDraw.Draw(im)
        g.text((64, 44), "GOWITHDME", font=bold(30), fill=(251, 191, 36))
        if logo: im.paste(logo, (W - 64 - 72, 32), logo)
        g.text((64, 96), t1, font=_fit(g, t1, bold, 92, W - 128), fill="white")
        g.text((64, 190), t2, font=_fit(g, t2, bold, 92, W - 128), fill=(251, 191, 36))
        y = 312
        for i, (name, n, c) in enumerate(rows):
            top = i == 0
            g.rounded_rectangle((64, y, W - 64, y + 76), 20, fill=(251, 191, 36) if top else (24, 108, 88))
            fg = (11, 58, 45) if top else "white"
            g.text((92, y + 12), str(i + 1), font=bold(48), fill=fg)
            g.text((160, y + 14), name, font=_fit(g, name, bold, 40, 560), fill=fg)
            meta = f"{n} {u_ev} · {c} {u_ct}"
            f = reg(32); g.text((W - 92 - g.textlength(meta, font=f), y + 22), meta, font=f, fill=fg)
            y += 88
        g.text((64, H - 46), url, font=reg(26), fill=(209, 233, 224))
        out = os.path.join(root, "assets", f"og-paling-sering-manggung{suf}.jpg")
        im.save(out, "JPEG", quality=86, optimize=True, progressive=True)
    print("gen_og_psm:", [r[0] for r in rows])
    return True
