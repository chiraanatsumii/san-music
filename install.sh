#!/usr/bin/env bash
# Perbaiki venv yang pip-nya hilang, lalu pasang dependensi.
# Pakai di panel hosting sebagai perintah install: bash install.sh
set -euo pipefail
cd "$(dirname "$0")"

# Pakai Python dari venv yang aktif (Altare memakai .venv), bukan Python sistem.
if [ -n "${VIRTUAL_ENV:-}" ] && [ -x "$VIRTUAL_ENV/bin/python" ]; then
  PY="$VIRTUAL_ENV/bin/python"
elif [ -x ".venv/bin/python" ]; then
  PY=".venv/bin/python"
else
  PY="${PYTHON:-python3}"
fi
echo "[install] memakai $PY ($("$PY" -V 2>&1))"

if ! "$PY" -m pip --version >/dev/null 2>&1; then
  echo "[install] pip tidak ditemukan, mencoba ensurepip..."
  "$PY" -m ensurepip --upgrade >/dev/null 2>&1 || true
fi

if ! "$PY" -m pip --version >/dev/null 2>&1; then
  echo "[install] ensurepip gagal, mengambil get-pip.py..."
  curl -fsSL https://bootstrap.pypa.io/get-pip.py | "$PY"
fi

# Ruang disk terbatas: buang cache pip lama sebelum memasang.
"$PY" -m pip cache purge >/dev/null 2>&1 || true
rm -rf "${HOME}/.cache/pip" 2>/dev/null || true

# Coba pasang semua (termasuk Node untuk yt-dlp). Bila disk tidak cukup,
# tetap jalankan aplikasi tanpa Node agar situs tidak mati.
if ! "$PY" -m pip install --no-cache-dir --upgrade -r server/requirements.txt; then
  echo "[install] PERINGATAN: gagal memasang semua paket (kemungkinan disk penuh)."
  echo "[install] mencoba tanpa nodejs-wheel-binaries..."
  grep -v '^nodejs-wheel' server/requirements.txt > /tmp/requirements-no-node.txt
  "$PY" -m pip install --no-cache-dir --upgrade -r /tmp/requirements-no-node.txt
fi
echo "[install] selesai."
