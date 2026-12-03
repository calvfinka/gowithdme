#!/usr/bin/env python3
"""Kirim alert untuk ADMIN ke channel Discord PRIVAT (dipanggil dari workflow saat ada yang gagal).

Pakai:  python3 tools/discord_admin.py "Judul alert" ["keterangan tambahan"]
Env:    DISCORD_WEBHOOK_ADMIN  URL webhook channel privat (GitHub Secret, JANGAN di repo, chat, atau log).
        DRY=1                  cetak isi pesan saja, tidak mengirim.

Aturan: tanpa secret -> dilewati; kegagalan kirim tidak pernah menggagalkan workflow; URL webhook tidak pernah dicetak;
tidak ada mention (@everyone/@here dimatikan lewat allowed_mentions).
"""
import json, os, sys, urllib.request, urllib.error

def main():
    title = (sys.argv[1] if len(sys.argv) > 1 else "Alert GoWithDME")[:200]
    note = (sys.argv[2] if len(sys.argv) > 2 else "")[:1000]
    hook = os.environ.get("DISCORD_WEBHOOK_ADMIN", "").strip()
    dry = os.environ.get("DRY") == "1"
    if not hook and not dry:
        print("discord-admin: DISCORD_WEBHOOK_ADMIN belum diisi, dilewati"); return 0
    srv, repo, run = os.environ.get("GITHUB_SERVER_URL", ""), os.environ.get("GITHUB_REPOSITORY", ""), os.environ.get("GITHUB_RUN_ID", "")
    lines = [note] if note else []
    if srv and repo and run:
        lines.append(f"[Buka log run]({srv}/{repo}/actions/runs/{run})")
    wf = os.environ.get("GITHUB_WORKFLOW", "")
    if wf: lines.append(f"Workflow: {wf}")
    payload = {"username": "GoWithDME Alerts", "allowed_mentions": {"parse": []},
               "embeds": [{"title": "⚠️ " + title, "description": "\n".join(lines)[:1800], "color": 0xE4501A}]}
    if dry:
        print(json.dumps(payload, ensure_ascii=False, indent=2)); return 0
    req = urllib.request.Request(hook, data=json.dumps(payload).encode("utf-8"), method="POST",
        headers={"Content-Type": "application/json", "User-Agent": "GoWithDME-Alerts/1.0 (+https://gowithdme.com)"})
    try:
        urllib.request.urlopen(req, timeout=20).read()
        print("discord-admin: alert terkirim")
    except (urllib.error.URLError, OSError) as ex:
        print("discord-admin: gagal kirim (diabaikan):", type(ex).__name__)  # jangan cetak URL
    return 0

if __name__ == "__main__":
    sys.exit(main())
