# Membaca teks harga tiket ("Rp25k", "Rp. 170,000", "IDR 4,450,000", "Rp1,2 juta", "Rp50-125k") menjadi rupiah (harga TERENDAH yang tercantum).
# Dipakai tools/build.py (offers.price di JSON-LD halaman event) dan tools/jelajah.py (kalimat "harga terendah").
# Prinsip: lebih baik tidak mengisi (None) daripada mengisi angka salah. Angka <1000 tanpa awalan Rp/IDR atau singkatan k/rb/jt diabaikan.
import re

_MUL={"k":1000,"rb":1000,"ribu":1000,"jt":10**6,"juta":10**6}
_TOK=re.compile(r"(?:(Rp\.?|IDR)\s*)?(\d[\d.,]*\d|\d)\s*(k\b|rb\b|ribu\b|jt\b|juta\b)?",re.I)

def price_all(lb):
    """Semua nominal rupiah yang terbaca di label, urut kemunculan."""
    if not lb: return []
    toks=[]
    for m in _TOK.finditer(str(lb)):
        cur,num,suf=m.group(1),m.group(2),(m.group(3) or "").lower()
        dotted=bool(re.fullmatch(r"\d+([.,]\d{3})+",num))   # pemisah ribuan ("82.000", "4,450,000", juga salah ketik "4500.000")
        if cur or suf or dotted: toks.append((num,suf,dotted,bool(cur) or dotted))
    # Singkatan tanpa Rp/IDR dan tanpa pemisah ribuan ("5K" pada lomba lari 5K, "110K-255") hanya dipercaya bila label tidak punya nominal berawalan Rp/IDR
    strong=any(t[3] for t in toks)
    out=[]
    for i,(num,suf,dotted,sure) in enumerate(toks):
        if strong and not sure: continue
        mul=_MUL.get(suf,1)
        if dotted: v=int(re.sub(r"[.,]","",num))*mul
        else:
            try: v=float(num.replace(",","."))
            except ValueError: continue
            if not suf and v<1000:   # "Rp50-125k": angka depan ikut satuan angka berikutnya
                nxt=next((t[1] for t in toks[i+1:] if t[1]),"")
                if nxt: mul=_MUL[nxt]
                else: continue       # "Rp50" tanpa satuan: tidak jelas, jangan ditebak
            v=v*mul
        v=int(round(v))
        if v>0: out.append(v)
    return out

def price_num(lb):
    """0 bila gratis, rupiah terendah bila terbaca, None bila tidak jelas."""
    if not lb: return None
    if re.search(r"gratis|free",str(lb),re.I): return 0
    a=price_all(lb)
    return min(a) if a else None
