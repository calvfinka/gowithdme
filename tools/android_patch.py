#!/usr/bin/env python3
"""Dijalankan SETELAH `npx cap add android` + `npx cap sync android` (lihat .github/workflows/android-apk.yml).
Dari folder android-app/: pasang google-services.json, channel notifikasi prioritas tinggi, ikon kecil notifikasi, izin Android 13+,
dan nomor versi dari nomor run GitHub."""
import os, re, shutil, sys

A = "android"
APP = f"{A}/app"
MAN = f"{APP}/src/main/AndroidManifest.xml"
RES = f"{APP}/src/main/res"

if not os.path.exists("google-services.json"):
    sys.exit("google-services.json tidak ada")
shutil.copy("google-services.json", f"{APP}/google-services.json")

m = open(MAN, encoding="utf-8").read()
for perm in ("android.permission.POST_NOTIFICATIONS", "android.permission.VIBRATE"):
    if perm not in m:
        m = m.replace("<application", f'<uses-permission android:name="{perm}" />\n    <application', 1)
meta = (
    '\n        <meta-data android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="gwm_high" />'
    '\n        <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_gwm" />'
    '\n        <meta-data android:name="com.google.firebase.messaging.default_notification_color" android:resource="@color/gwm_green" />\n'
)
if "default_notification_channel_id" not in m:
    m = m.replace("</application>", meta + "    </application>", 1)
open(MAN, "w", encoding="utf-8").write(m)

os.makedirs(f"{RES}/drawable", exist_ok=True)
os.makedirs(f"{RES}/values", exist_ok=True)
# ikon kecil notifikasi: harus satu warna (putih) dengan latar transparan; Android mewarnainya sendiri
open(f"{RES}/drawable/ic_stat_gwm.xml", "w", encoding="utf-8").write(
    '<?xml version="1.0" encoding="utf-8"?>\n'
    '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">\n'
    '  <path android:fillColor="#FFFFFFFF" android:pathData="M12,2C8.13,2 5,5.13 5,9c0,5.25 7,13 7,13s7,-7.75 7,-13c0,-3.87 -3.13,-7 -7,-7zM12,11.5c-1.38,0 -2.5,-1.12 -2.5,-2.5s1.12,-2.5 2.5,-2.5 2.5,1.12 2.5,2.5 -1.12,2.5 -2.5,2.5z"/>\n'
    '</vector>\n')
open(f"{RES}/values/gwm_colors.xml", "w", encoding="utf-8").write(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="gwm_green">#0E5A46</color>\n</resources>\n')

g = f"{APP}/build.gradle"
t = open(g, encoding="utf-8").read()
run = os.environ.get("GITHUB_RUN_NUMBER", "1")
t, n1 = re.subn(r"versionCode\s+\d+", f"versionCode {run}", t, count=1)
t, n2 = re.subn(r'versionName\s+"[^"]*"', f'versionName "1.0.{run}"', t, count=1)
open(g, "w", encoding="utf-8").write(t)
print(f"patch ok: versionCode={run} (gradle diubah: {n1 and n2 and 'ya' or 'tidak'})")
