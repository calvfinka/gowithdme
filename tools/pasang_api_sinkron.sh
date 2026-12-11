#!/usr/bin/env bash
# OPSIONAL. Menambah SATU baris ke .github/workflows/sinkron.yml supaya api/v1 ikut diperbarui
# setiap sinkron konten (tiap event terbit + cadangan harian). Aman diulang (tidak menambah dua kali).
#   bash tools/pasang_api_sinkron.sh          # pasang
#   bash tools/pasang_api_sinkron.sh --cek    # hanya cek, tidak mengubah
set -eu
cd "$(git rev-parse --show-toplevel)"
F=.github/workflows/sinkron.yml
[ -f "$F" ] || { echo "Tidak ketemu $F"; exit 1; }
if grep -q "tools/gen_api.py" "$F"; then echo "Sudah terpasang di $F"; exit 0; fi
[ "${1:-}" = "--cek" ] && { echo "Belum terpasang. Jalankan tanpa --cek untuk memasang."; exit 1; }
grep -q "python3 tools/bersih_lama.py" "$F" || { echo "Baris acuan 'python3 tools/bersih_lama.py' tidak ada; tambahkan manual: python3 tools/gen_api.py setelah gen_events."; exit 1; }
# sisipkan setelah baris bersih_lama.py, dengan indentasi yang sama
sed -i -E 's#^([[:space:]]*)python3 tools/bersih_lama\.py[[:space:]]*$#&\n\1python3 tools/gen_api.py#' "$F"
grep -n "gen_api" "$F"
echo "Terpasang. Periksa dengan: git diff $F"
