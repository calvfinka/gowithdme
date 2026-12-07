#!/usr/bin/env python3
"""Penata server Discord GoWithDME (aman dijalankan ulang, tidak menghapus apa pun).

Membuat/merapikan: role, kategori, channel teks, channel suara.
- Channel yang SUDAH ada (dicocokkan lewat nama) dipakai ulang dan dipindah ke kategori yang sesuai.
- Kategori lama "Information", "Text Channels", "Voice Channels" diganti namanya, bukan dibuat ulang.
- Channel baca-saja (pengumuman, event, dst.) dikunci: anggota biasa tidak bisa mengirim pesan.
- Kategori ADMIN privat (hanya Moderator ke atas) dibuat hanya untuk channel baru.
- Pesan aturan diposting ke #welcome-and-rules HANYA bila channel itu masih kosong.

Env: DISCORD_BOT_TOKEN, DISCORD_GUILD_ID. DRY=1 -> hanya menampilkan rencana, tidak mengubah apa pun.
Hanya pustaka standar Python. Token tidak pernah dicetak.
"""
import json, os, sys, time, urllib.request, urllib.error

API = "https://discord.com/api/v10"
VIEW, SEND = 1 << 10, 1 << 11
THREADS = (1 << 35) | (1 << 38)  # buat thread publik + kirim di thread

ROLES = [  # (nama, warna, tampil terpisah)
    ("Moderator", 0xE67E22, True),
    ("Member", 0x2ECC71, False),
    ("Pendaki", 0x1ABC9C, False),
    ("Pemburu Konser", 0x9B59B6, False),
]

TEXT, VOICE = 0, 2
# (kategori, alias nama lama, [(channel, tipe, mode, topik)])  mode: open | ro (baca saja) | priv (privat)
SPEC = [
    ("INFORMASI", ["information"], [
        ("welcome-and-rules", TEXT, "ro", "Aturan server dan cara menghubungkan akun gowithdme.com"),
        ("announcements", TEXT, "ro", "Pengumuman resmi GoWithDME"),
        ("patch-log", TEXT, "ro", "Catatan pembaruan website dan aplikasi"),
    ]),
    ("EVENT", [], [
        ("new-event", TEXT, "ro", "Event baru dari gowithdme.com (otomatis)"),
        ("digest-mingguan", TEXT, "ro", "Ringkasan event 14 hari ke depan, tiap minggu (otomatis)"),
        ("konser", TEXT, "open", "Ngobrol soal konser dan festival musik"),
        ("naik-gunung", TEXT, "open", "Open trip, jalur, dan tips pendakian"),
    ]),
    ("KOMUNITAS", ["text channels"], [
        ("cari-teman", TEXT, "open", "Cari teman berangkat ke event. Cantumkan event, tanggal, dan kota"),
        ("tanya-jawab", TEXT, "open", "Tanya apa saja soal event, tiket, dan website"),
        ("tips", TEXT, "open", "Tips hemat, aman, dan seru"),
        ("general", TEXT, "open", "Obrolan umum"),
        ("off-topic", TEXT, "open", "Bebas, asal sopan"),
    ]),
    ("KOTA", [], [(c, TEXT, "open", "Obrolan dan ajakan khusus " + t) for c, t in [
        ("jakarta", "Jakarta"), ("bandung", "Bandung"), ("semarang", "Semarang"),
        ("yogyakarta", "Yogyakarta"), ("bogor", "Bogor"), ("malang", "Malang"),
        ("surabaya", "Surabaya"), ("bali", "Bali")]]),
    ("ADMIN", [], [
        ("admin-alerts", TEXT, "priv", "Peringatan sistem (Supabase, sinkron, dll.)"),
        ("laporan-pengguna", TEXT, "priv", "Laporan dan moderasi"),
    ]),
    ("SUARA", ["voice channels"], [
        ("Lounge", VOICE, "open", None),
        ("Meeting Room", VOICE, "open", None),
    ]),
]

RULES = """**Selamat datang di GoWithDME** 👋
Komunitas cari teman berangkat ke konser, festival, dan naik gunung. Info event lengkap: https://gowithdme.com

**Aturan singkat**
1. Saling menghormati. Dilarang SARA, ujaran kebencian, pelecehan, dan ancaman.
2. Tidak ada spam atau iklan tanpa izin. Mau promosi event? Ajukan lewat https://gowithdme.com/id/ajukan
3. Soal tiket: waspada penipuan. Jangan kirim uang, kode OTP, atau foto KTP ke orang yang baru dikenal.
4. Ketemuan dengan teman baru: pilih tempat ramai dan kabari orang terdekat. Naik gunung: ikuti aturan basecamp.
5. Moderator berhak menghapus pesan atau mengeluarkan anggota yang melanggar.

**Hubungkan akun**
Masuk dengan Discord di https://gowithdme.com/id/login agar akunmu terhubung dan otomatis mendapat peran **Member**.
Syarat dan kebijakan: https://gowithdme.com/id/terms
"""

DRY = os.environ.get("DRY") == "1"
TOKEN = os.environ.get("DISCORD_BOT_TOKEN", "").strip()
GUILD = os.environ.get("DISCORD_GUILD_ID", "").strip()
LOG = []


def api(method, path, body=None):
    """Panggil API Discord; ulangi bila kena rate limit. Mengembalikan (status, json)."""
    data = json.dumps(body).encode() if body is not None else None
    for _ in range(5):
        req = urllib.request.Request(API + path, data=data, method=method, headers={
            "Authorization": "Bot " + TOKEN, "Content-Type": "application/json",
            "User-Agent": "DiscordBot (https://gowithdme.com, 1.0)"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                raw = r.read()
                return r.status, (json.loads(raw) if raw else None)
        except urllib.error.HTTPError as e:
            raw = e.read()
            try:
                js = json.loads(raw) if raw else None
            except ValueError:
                js = None
            if e.code == 429:
                time.sleep(float((js or {}).get("retry_after", 1)) + 0.3)
                continue
            return e.code, js
    return 429, None


def say(msg):
    print(msg)
    LOG.append(msg)


def write(method, path, body, what):
    """Perubahan sungguhan; pada DRY hanya dicatat."""
    if DRY:
        say("[rencana] " + what)
        return {"id": "dry-" + what, "name": (body or {}).get("name", "")}
    st, js = api(method, path, body)
    if st >= 300:
        msg = (js or {}).get("message", "")
        say("[GAGAL %s] %s: %s" % (st, what, msg))
        if st == 403:
            say("   -> bot kurang izin. Beri izin Manage Channels, Manage Roles, View Channels, "
                "Send Messages, Create Instant Invite, dan pastikan role bot ada di atas role lain.")
        return None
    say("[ok] " + what)
    return js


def main():
    if not TOKEN or not GUILD:
        sys.exit("DISCORD_BOT_TOKEN dan DISCORD_GUILD_ID wajib diisi (GitHub > Settings > Secrets).")
    st, roles = api("GET", "/guilds/%s/roles" % GUILD)
    if st != 200:
        sys.exit("Tidak bisa membaca server (HTTP %s). Cek token, Guild ID, dan apakah bot sudah diundang." % st)
    st, chans = api("GET", "/guilds/%s/channels" % GUILD)
    if st != 200:
        sys.exit("Tidak bisa membaca channel (HTTP %s)." % st)
    everyone = GUILD

    # --- Role
    rid = {r["name"].lower(): r["id"] for r in roles}
    for name, color, hoist in ROLES:
        if name.lower() in rid:
            say("[ada] role " + name)
            continue
        js = write("POST", "/guilds/%s/roles" % GUILD,
                   {"name": name, "color": color, "hoist": hoist, "mentionable": name != "Member"}, "buat role " + name)
        if js:
            rid[name.lower()] = js["id"]
    mod = rid.get("moderator")

    def overwrites(mode):
        if mode == "ro":
            return [{"id": everyone, "type": 0, "allow": "0", "deny": str(SEND | THREADS)}]
        if mode == "priv":
            ow = [{"id": everyone, "type": 0, "allow": "0", "deny": str(VIEW)}]
            if mod and not str(mod).startswith("dry-"):
                ow.append({"id": mod, "type": 0, "allow": str(VIEW | SEND), "deny": "0"})
            return ow
        return None

    def find(name, typ):
        for c in chans:
            if c["type"] == typ and c["name"].lower() == name.lower():
                return c
        return None

    # --- Kategori + channel
    for cat, aliases, items in SPEC:
        c = find(cat, 4)
        renamed = False
        if not c:
            for a in aliases:
                c = find(a, 4)
                if c:
                    js = write("PATCH", "/channels/%s" % c["id"], {"name": cat}, "ganti nama kategori %s -> %s" % (c["name"], cat))
                    renamed = True
                    break
        priv = any(m == "priv" for _, _, m, _ in items)
        if not c:
            body = {"name": cat, "type": 4}
            if priv:
                body["permission_overwrites"] = overwrites("priv")
            c = write("POST", "/guilds/%s/channels" % GUILD, body, "buat kategori " + cat)
            if not c:
                continue
        elif not renamed:
            say("[ada] kategori " + cat)
        cid = c["id"]
        for name, typ, mode, topic in items:
            ch = find(name, typ)
            if ch:
                if ch.get("parent_id") != cid:
                    write("PATCH", "/channels/%s" % ch["id"], {"parent_id": cid}, "pindahkan #%s ke %s" % (name, cat))
                else:
                    say("[ada] #" + name)
                if mode == "ro":
                    if name == "welcome-and-rules":
                        post_rules(ch["id"], only_if_empty=True)  # sebelum dikunci
                    write("PUT", "/channels/%s/permissions/%s" % (ch["id"], everyone),
                          {"type": 0, "allow": "0", "deny": str(SEND | THREADS)}, "kunci baca-saja #" + name)
                continue
            body = {"name": name, "type": typ, "parent_id": cid}
            if topic:
                body["topic"] = topic
            # baca-saja dikunci SETELAH aturan diposting (lihat bawah); privat langsung
            if mode == "priv":
                body["permission_overwrites"] = overwrites("priv")
            js = write("POST", "/guilds/%s/channels" % GUILD, body, "buat #%s di %s" % (name, cat))
            if js and mode == "ro":
                if name == "welcome-and-rules":
                    post_rules(js["id"])
                write("PUT", "/channels/%s/permissions/%s" % (js["id"], everyone),
                      {"type": 0, "allow": "0", "deny": str(SEND | THREADS)}, "kunci baca-saja #" + name)

    summ = os.environ.get("GITHUB_STEP_SUMMARY")
    if summ:
        with open(summ, "a", encoding="utf-8") as f:
            f.write("### Penata Discord%s\n```\n%s\n```\n" % (" (uji coba)" if DRY else "", "\n".join(LOG)))
    print("\nSelesai." + (" Ini uji coba: tidak ada yang diubah." if DRY else ""))


def post_rules(channel_id, only_if_empty=False):
    if DRY:
        say("[rencana] posting aturan ke #welcome-and-rules (bila kosong)")
        return
    if only_if_empty:
        st, msgs = api("GET", "/channels/%s/messages?limit=1" % channel_id)
        if st != 200 or msgs:
            return
    st, js = api("POST", "/channels/%s/messages" % channel_id, {"content": RULES})
    say("[ok] aturan diposting" if st < 300 else "[lewati] aturan tidak diposting (HTTP %s; izin Send Messages?)" % st)


if __name__ == "__main__":
    main()
