# Musik Coklat – backend Python (YouTube Music, audio + cover saja)

Isi ZIP:
- `html/`    website temanmu (music-audius.html/.css/.js, feedback_supabase.sql)
- `server/`  backend Python (menggantikan server.js / package.json)
- `Dockerfile` untuk deploy online (opsional)

## Apa yang diubah
- Dihapus: `server.js` dan `package.json` (backend Node yang hanya proxy iTunes dan sudah tidak dipakai JS).
- Ditambah: `server/` Python: cari lagu, tangga lagu, dan streaming audio dari YouTube Music.
- `music-audius.js`: pencarian/chart lewat YouTube Data API + pemutar video iframe DIGANTI backend Python
  dan `<audio>` (hanya cover + audio, tanpa video). API key YouTube di JS dihapus.
- Tombol "Video" tetap ada di UI, tapi menampilkan toast "Video dinonaktifkan" dan tetap mode Cover.
- Ditambah: pemanasan lagu berikutnya, notifikasi status ("Server musik sedang bangun...",
  "Lagu sedang dirender...", dst.), coba ulang otomatis, ping agar server gratis tidak tidur.
- Kode iTunes yang sudah mati ikut dibuang. Label lagu Disukai yang salah ("Pratinjau 30 detik") dibenahi.
- TIDAK diubah: music-audius.html, music-audius.css, fitur Masukan (Supabase), Lihat semua, navigasi,
  Disukai, filter mood/genre, dan semua tampilan.

## Menjalankan di Linux Debian
1. Pasang kebutuhan dasar:
   ```
   sudo apt update
   sudo apt install -y python3 python3-venv python3-pip unzip curl nodejs
   node -v
   ```
   (Node dibutuhkan yt-dlp, minimal versi 20. Debian Trixie sudah memenuhi.)
2. Ekstrak ZIP dan masuk foldernya:
   ```
   cd ~/Downloads
   unzip musik-coklat-ytmusic-v2.zip -d musik-coklat-v2
   cd musik-coklat-v2
   ```
3. Buat lingkungan Python:
   ```
   python3 -m venv venv
   source venv/bin/activate
   ```
4. Pasang dependensi:
   ```
   pip install -r server/requirements.txt
   ```
5. Jalankan server (biarkan terminal terbuka):
   ```
   python server/app.py
   ```
6. Buka browser ke http://localhost:8000 . Server menyajikan website sekaligus, jadi
   `YTM_API` di music-audius.js dibiarkan "".

Menjalankan lagi lain waktu:
```
cd ~/Downloads/musik-coklat-v2
source venv/bin/activate
python server/app.py
```
Berhenti: Ctrl+C.

## Kalau mau online (entry point)
1. Deploy ZIP sebagai Docker (Render / Railway / VPS). Dapat URL, mis. https://musikku.onrender.com
2. Tes https://URL-KAMU/api/health dan https://URL-KAMU/api/search?q=radiohead
3. Di `html/music-audius.js` paling atas isi: `const YTM_API="https://musikku.onrender.com";`
   (atau isi `content` pada `<meta name="music-api-base">` di HTML).
4. Bila website di hosting terpisah, set env `ALLOWED_ORIGINS=https://websitekamu.com` di server.

## Deploy otomatis ke SFTP (GitHub Actions)
Workflow ada di `.github/workflows/deploy.yml`; jalan saat push ke `main` atau manual
(Actions > Deploy ke SFTP > Run workflow). Isi dulu di GitHub, Settings > Secrets and variables > Actions:
- Secret `SFTP_PASSWORD` (wajib; password SFTP dari halaman Team)
- Secret `SFTP_HOST`, `SFTP_PORT`, `SFTP_USER` (opsional; bawaan `sg-sqp07.d1tare.global`, `3128`, `tenant_0816ec97.db495872`)
- Variable `SFTP_REMOTE_DIR` (opsional; folder tujuan di server, bawaan `./`)

Yang diunggah: seluruh proyek kecuali `.git`, `.github`, `.venv`, `__pycache__`, `*.pyc`,
`cloudflared.deb`, dan `pyvenv.cfg`. File di server yang tidak ada di repo tidak dihapus.

## Kalau lagu tidak bisa diputar ("Sign in to confirm you're not a bot")
YouTube memblokir IP server (biasanya IP datacenter/hosting) dan meminta verifikasi bot.
Log akan penuh pesan `Sign in to confirm you're not a bot`. Solusi: isi salah satu env di server:
- `YTDLP_COOKIES_CONTENT` = isi file cookies.txt (Netscape) langsung, atau
- `YTDLP_COOKIES_B64` = isi cookies.txt yang di-encode base64, atau
- `YTDLP_COOKIES` = path file cookies.txt di server, atau
- `YTDLP_PROXY` = proxy residensial, mis. `http://user:pass@host:port`

Cara ambil cookies.txt: login YouTube di browser, pakai ekstensi "Get cookies.txt LOCALLY"
(atau `yt-dlp --cookies-from-browser chrome --cookies cookies.txt`), lalu salin isinya.
Cek status: `GET /api/health` menampilkan `cookies` dan `proxy` (true/false).

## Catatan
- Masukan (Supabase): jalankan feedback_supabase.sql di Supabase, lalu isi SUPABASE_URL dan
  SUPABASE_ANON_KEY di music-audius.js (tidak saya ubah).
- Pemutaran pertama tiap lagu 2-5 detik (server mencari link audio), berikutnya dicache.
- Bila diblokir "Sign in to confirm you're not a bot": pakai VPS biasa atau env YTDLP_COOKIES / YTDLP_PROXY.
- Bila audio mendadak gagal: `pip install -U yt-dlp ytmusicapi`, lalu jalankan ulang.
- Mengambil audio dari YouTube melanggar ketentuan layanan YouTube dan hak cipta; aman untuk
  eksperimen pribadi, berisiko untuk situs publik/komersial.
- API key YouTube yang tadinya tertulis di music-audius.js sudah dihapus. Karena pernah terpajang
  di kode, sebaiknya dihapus/diregenerasi di Google Cloud Console.
