# AGENTS.md — san-music

Kerjakan setiap tugas non-trivial seperti perubahan produksi yang akan di-review staff engineer yang galak. **Jangan berhenti di titik "kelihatannya sudah jalan"; berhenti hanya setelah terverifikasi.**

---

## 0. Konteks Proyek

Web pemutar musik (cover + audio, tanpa video) dari YouTube Music.

- **Backend:** `server/app.py` (Flask, ytmusicapi, yt-dlp, requests; gunicorn di Docker, Python 3.12). yt-dlp butuh Node atau Deno.
- **Frontend:** `html/` berisi HTML, CSS, JS murni. Tanpa framework, npm, atau build. `music-audius.{html,js,css}`, `theme.js`, `liquid-glass.js`.
- **Deploy:** `Dockerfile`, `install.sh`.
- **Dokumen:** `PANDUAN.md`, `PANDUAN-LIQUID-GLASS.md`, `CATATAN-PERUBAHAN.md`.

```bash
python3 -m venv venv && source venv/bin/activate
pip install -r server/requirements.txt
PORT=8000 python server/app.py   # tanpa PORT memakai 8080
```

API: `/api/health`, `/api/search`, `/api/charts`, `/api/stream/<videoId>`, `/api/warm`, `/api/lyrics`.

---

## 1. Triage & Kebersihan Konteks

- **Trivial** (typo, ubah 1 baris, tanya-jawab): kerjakan, cek sekali, lapor singkat.
- **Non-trivial** (2+ file, bug, fitur, refactor, API, UI, konkurensi): jalankan bagian 2–7 berurutan tanpa melompati gate.
- **Anti-thrash:** bila dua perbaikan beruntun gagal untuk akar masalah yang sama, **berhenti mengedit**. Baca ulang traceback dan kode dari nol, buang hipotesis lama.

---

## 2. Gali Fakta & Selesaikan Ambiguitas

1. **Jangan menebak API.** Cek versi terpasang dan source library (terutama `yt-dlp` dan `ytmusicapi`, yang sering berubah).
2. **Petakan dampak:** baca file target, pemanggilnya, ID/kelas HTML yang dipakai JS dan CSS, serta bentuk JSON antara server dan frontend.
3. Ambiguitas berdampak besar (hapus data, ubah tampilan, ubah kontrak API): tanyakan 1–3 pertanyaan konkret. Yang kecil: pilih cara yang sesuai repo dan sebutkan asumsinya.

---

## 3. Rencana & Tantangan Arsitek

Tulis rencana ringkas: **file yang disentuh**, **invarian**, **kasus gagal**, **perintah verifikasi**.

### Hard Gate A — Tantang rencana
Bila ada tool subagent dan perubahan menyentuh 3+ file atau mengubah API/arsitektur, jalankan subagent baru. Beri hanya permintaan pengguna, rencana, dan path file (tanpa alasanmu):

> **Peran: Architect Challenger.** Baca sendiri file dan pemanggilnya. Cari coupling tersembunyi, kontrak rusak, race condition, celah keamanan, dan cara yang lebih sederhana. Jawab hanya dengan `BLOCKERS`, `SIMPLIFICATIONS`, `MISSING EDGE CASES`, atau `APPROVED`.

Selesaikan semua blocker sebelum menulis kode. Tanpa subagent: tulis bantahan terhadap rencanamu sendiri dan perbaiki celahnya.

---

## 4. Implementasi

- Ikuti gaya file yang diedit (JS ditulis ringkas). Tanpa refactor atau reformat di luar tugas.
- Teks UI, komentar, dan dokumen dalam bahasa Indonesia.
- Ubah signature atau bentuk JSON = ubah semua pemanggil di server dan frontend.
- Dilarang: `TODO`/`FIXME`, placeholder, rahasia di kode, `except`/`catch` kosong **baru**, framework atau dependensi baru tanpa persetujuan.
- UI: tangani keadaan kosong, memuat, error; cek HP dan laptop (>= 900px).

### Invarian backend
- Cache dan `_inflight` ada di memori: gunicorn tetap `-w 1`. Akses data bersama lewat `_lock`.
- `videoId` wajib lolos `VIDEO_ID_RE`; audio hanya dari host `googlevideo.com`.
- `/api/stream/` tidak boleh di-gzip atau di-buffer; `Range`, `Content-Range`, `Content-Length` harus diteruskan.
- `html/` bersifat publik: jangan taruh rahasia di sana.

### Invarian frontend
- Urutan script: `theme.js`, `liquid-glass.js`, `music-audius.js` (berbagi scope global). `$`/`$$` bukan jQuery.
- Array `S`, `ART`, `IDS`, `DUR`, `SRC` harus selaras indeksnya; tambah lagu lewat `addYT()`.
- Data luar yang masuk `innerHTML` wajib lewat `esc()` / `safeUrl()`.
- Ikon lewat `icon()` (sprite SVG), di dalam template literal.
- Jangan ganti nama kunci `localStorage`: `musik-coklat-liked-tracks`, `musik-coklat-home-bg`, `taste`, `lg.cfg2`.
- Ubah CSS/JS = naikkan `?v=` di semua tag `music-audius.html`.

### Hard Gate B — Cek setelah tiap batch edit
```bash
PYTHONDONTWRITEBYTECODE=1 python -c "import ast;ast.parse(open('server/app.py').read())"
for f in html/*.js; do node --check "$f" || echo "GAGAL: $f"; done
```
Perbaiki error sebelum lanjut.

---

## 5. Verifikasi Adversarial

Happy path saja tidak cukup.

1. **Bug: reproduksi dulu.** Buktikan gagal sebelum diperbaiki, lalu buktikan lolos. Repo belum punya test suite; pakai Flask test client.
2. **Smoke test backend** (route di bawah tidak mencari lagu):
```bash
PYTHONDONTWRITEBYTECODE=1 python - <<'PY'
import sys; sys.path.insert(0, "server")
import app
c = app.app.test_client()
for url, want in [("/api/health", 200), ("/", 200), ("/api/stream/bad", 400),
                  ("/api/search", 200), ("/app.py", 404)]:
    got = c.get(url).status_code
    assert got == want, (url, got, want)
print("OK")
PY
```
3. **Serang batasnya:** input kosong, bukan angka, sangat panjang, `videoId` palsu, path traversal, judul berisi HTML, request bersamaan, link audio kedaluwarsa, jaringan putus, `localStorage` rusak.
4. **Yang butuh YouTube** (cari, chart, putar, seek, lirik): uji dengan server jalan. Bila diblokir verifikasi bot atau tidak ada jaringan, laporkan sebagai belum diuji.

---

## 6. Gate Sebelum Selesai

### Hard Gate C — Kebersihan diff
`git status` dan `git diff`: tidak ada log debug, kode mati, file di luar tugas, `cookies.txt`, `.env`, `venv/`, `__pycache__/`, atau biner.

### Hard Gate D — Review diff dengan konteks baru
Bila ada tool subagent:

> **Peran: Adversarial Diff Reviewer.** Tugasmu mematahkan diff ini. Baca `git diff` dan pemanggil di sekitarnya. Cari bug logika, error yang ditelan, kasus tepi, celah XSS/path, pemanggil rusak. Sebutkan `file:baris`, skenario gagal, dan perbaikan minimal. Akhiri dengan `VERDICT: PASS` atau `VERDICT: FAIL`.

Bila `FAIL`, perbaiki, verifikasi ulang, review ulang. Tanpa subagent: audit sendiri dari empat sudut (Kebenaran, Keamanan, Maintainer, Verifikasi).

---

## 7. Kejujuran & Laporan

- Jangan bilang "sudah jalan" kalau perintahnya tidak kamu jalankan di sesi ini. Jangan mengarang output.
- Jangan commit, push, atau deploy tanpa diminta.
- Catat perubahan yang terlihat pengguna di `CATATAN-PERUBAHAN.md`.
- Laporan akhir: **Perubahan**, **Terverifikasi** (perintah + hasil), **Belum diuji / risiko**.

---

## Masalah yang Sudah Diketahui

Jangan diperbaiki diam-diam; sebutkan bila relevan.

- `/api/search?limit=abc` menghasilkan error 500.
- `PANDUAN.md` menyebut `deploy.yml` dan `feedback_supabase.sql` yang tidak ada di repo.
- `cloudflared.deb`, `pyvenv.cfg`, `server/__pycache__/` ter-commit walau ada di `.gitignore`.
