#!/usr/bin/env bash
# Perbaiki venv yang pip-nya hilang, lalu pasang dependensi.
# Pakai di panel hosting sebagai perintah install: bash install.sh
set -euo pipefail
cd "$(dirname "$0")"

PY="${PYTHON:-python3}"

if ! "$PY" -m pip --version >/dev/null 2>&1; then
  echo "[install] pip tidak ditemukan, mencoba ensurepip..."
  "$PY" -m ensurepip --upgrade >/dev/null 2>&1 || true
fi

if ! "$PY" -m pip --version >/dev/null 2>&1; then
  echo "[install] ensurepip gagal, mengambil get-pip.py..."
  curl -fsSL https://bootstrap.pypa.io/get-pip.py | "$PY"
fi

"$PY" -m pip install --upgrade -r server/requirements.txt
echo "[install] selesai."
