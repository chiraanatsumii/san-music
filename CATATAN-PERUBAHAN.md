# Catatan Perubahan

## 1. Slider lagu bisa digeser
- `music-audius.js`: slider memakai pointer events. Bisa digeser dengan jari/mouse dan tetap bisa diketuk. Waktu dan bar bergerak langsung saat digeser, lagu loncat saat jari dilepas.
- Navigasi keyboard (panah kiri/kanan = 5 detik) dan atribut `role="slider"`.
- `music-audius.css`: area sentuh slider diperbesar, thumb membesar saat digeser, `touch-action:none` supaya halaman tidak ikut ter-scroll.

## 2. Fitur lirik
- Tombol lirik = tombol yang dilingkari merah (ikon garis di pojok kiri bawah pemutar).
- Papan muncul dari bawah, mulai tepat di bawah tombol Putar/Jeda (tidak menutupi cover dan kontrol), punya gagang putih. Gagang digeser ke bawah atau diketuk untuk menutup.
- Pembatas blur di bawah gagang. Baris yang lewat naik ke situ lalu menghilang.
- Baris yang sedang dinyanyikan putih, baris lain redup. Tiga not muncul saat intro atau jeda instrumental. Setiap baris diberi tanda kutip. Font Inter.
- Papan bisa di-scroll manual. Auto-follow berhenti sekitar 3,5 detik lalu kembali ke baris aktif.
- Penyetelan sinkron: konstanta `LYR_DELAY` (detik) di `music-audius.js`. Sekarang 0,45. Naikkan jika baris putih masih mendahului suara, turunkan jika terlambat.
- `server/app.py`: endpoint baru `GET /api/lyrics` (LRCLIB lebih dulu, YouTube Music sebagai cadangan, di-cache). Server harus dijalankan ulang.
- `music-audius.html`: markup papan lirik dan pemuatan font Inter (Google Fonts).

## 3. Semua ikon jadi SVG
- Sprite SVG di awal `<body>` (`music-audius.html`), dipakai lewat `<use>`. Di JS lewat fungsi `icon(nama, terisi)`.
- Yang diganti: beranda, cari, koleksi, putar, jeda, sebelumnya, berikutnya, acak, ulang, suka, bagikan, lainnya, tutup, kembali, panah, teman, radio, album, dan lain-lain.
- Satu-satunya karakter non-ASCII yang tersisa adalah titik pemisah "•" di teks artis.

## Putaran 2: penyesuaian
1. **Notifikasi pemutaran**: kata "render" dihapus dari semua teks ("Lagu sedang disiapkan...", "Masih disiapkan, mohon tunggu..."). Saat notifikasi itu muncul, ikon pada tombol play (pemutar penuh dan mini player) berganti menjadi lingkaran berputar. Lingkaran hilang saat lagu mulai bunyi. Animasinya tetap jalan walau perangkat memakai mode kurangi gerakan.
2. **Papan lirik lebih sempit**: sisi kiri dan kanan diberi jarak 18px, sejajar dengan cover dan tombol di atasnya (`.lyr` di CSS).
3. **Ikon saran pencarian**: ikon panah di daftar Saran sekarang berada tepat di ujung kanan (kelas `.go`). Sebelumnya ikon itu ikut melebar karena aturan `.sug span{flex:1}`.
4. **Kapsul navigasi**: kapsul transparan dipertinggi sehingga ikon dan label tab sama-sama berada di dalamnya. Label tab aktif ikut berwarna aksen, sama seperti ikon.
5. **Bug tombol "Putar semua"**: tulisan mentah `${icon("play",1)}` muncul karena kode ikon saya taruh di dalam string kutip tunggal. Sudah dibenahi di dua tempat: hasil filter mood/genre di Beranda dan halaman detail Koleksi (Disukai/Tercache).

## Putaran 3: perbaikan
1. **Spinner**: hanya garis busur kecilnya yang berputar. Lingkaran tipis di belakangnya diam (animasi dipindah dari seluruh ikon ke elemen `.arc`).
2. **Tombol Acak (pojok kanan bawah Beranda)**: sebelumnya ikut bergeser saat halaman di-scroll karena posisinya `absolute` di dalam area gulir. Sekarang `fixed` sehingga diam di layar. Posisi awalnya sama seperti sebelumnya (`bottom:228px` di `.fab`).

## Putaran 4: perbaikan
1. **Spinner tidak di tengah**: ikon spinner tidak punya `viewBox` sehingga bergeser ke kanan bawah. Sudah ditambahkan, sekarang tepat di tengah tombol, sejajar dengan ikon play.
2. **Tombol Acak diturunkan**: dari `bottom:228px` menjadi `156px` (`.fab` di CSS), kini berjarak 18px di atas bar musik.

## Putaran 5: papan lirik 2 ukuran, layout laptop, kontrol baru
1. **HP: papan lirik bisa digeser ke atas.** Muncul dulu normal (di bawah tombol Putar). Gagang digeser ke atas = hampir penuh (masih ada jarak di atas) dan latar di belakangnya diburamkan; ke bawah = kembali normal, lalu tutup. Ketuk gagang / area buram = turun satu tingkat.
2. **Tombol Suka dan Bagikan** sekarang tepat di samping judul lagu (sebelumnya terlempar ke tengah karena aturan `.info div{flex:1}` ikut mengenai `.pill`). Judul panjang dipotong 2 baris.
3. **Laptop (layar >= 900px):** tombol lirik di pojok kanan atas. Papan muncul dari kanan, cover mengecil dan bergeser ke kiri; judul + Suka/Bagikan tetap di bawah cover. Gagang ada di sisi kiri papan: geser ke kanan = tutup, geser ke kiri = melebar (hampir penuh, latar diburamkan). Slider + tombol kontrol pindah ke bar mengambang yang naik dari bawah, di tengah layar di depan cover dan papan. Saat papan ditutup, kontrol kembali ke posisi semula.
4. **Tombol baru Mundur 10 detik dan Maju 10 detik** di kiri dan kanan tombol Putar/Jeda; jarak antar tombol dirapikan.
5. **Logika tombol Sebelumnya:** memakai riwayat lagu. Tombol tersembunyi (tempatnya tetap, tombol lain tidak bergeser) sampai pindah ke lagu lain, baik lewat Berikutnya, lagu habis, maupun memilih lagu lain. Setelah itu muncul dan kembali ke lagu yang tadi diputar. Berlaku juga di mini player.

## Putaran 6
- Laptop: bar kontrol dan cover ikut gerakan gagang saat papan digeser. Bar turun mengikuti saat papan melebar dan hilang saat penuh; saat papan digeser untuk menutup, cover bergerak ke tengah dan bar turun bersamaan. Jika batal, semuanya kembali. Bar juga dipusatkan tanpa bergantung animasi, dan server tidak lagi men-cache HTML/CSS/JS (`?v=30`).

## Lain-lain
- Versi file naik ke `?v=29` pada CSS dan JS agar browser memuat yang baru.
- Bagian lain tidak diubah.

## Putaran 7: website lebih ringan (tampilan tetap sama)
1. **Liquid glass tidak lagi membebani saat halaman dibuka** (`html/liquid-glass.js`):
   - Peta refraksi dan kilau hanya dibuat untuk kaca yang benar-benar terlihat. Kapsul tab dan bar mini player dihitung saat mulai; pemutar penuh, halaman Teman, dan bar kontrol laptop baru dihitung saat dibuka (dipicu otomatis oleh perubahan kelas).
   - Hasil dihitung lebih cepat: bagian tengah kaca yang mulus diisi langsung (lebar/tinggi dihitung per baris/kolom) dan perhitungan Snell/hypot/exp hanya dilakukan di pita tepi. Hasil pikselnya sama persis dengan versi sebelumnya (sudah diuji byte-per-byte untuk semua ukuran kaca).
   - Hasil disimpan di cache dan tidak dihitung ulang bila ukuran/konfigurasi tidak berubah (sebelumnya ikut dihitung ulang setiap resize, font selesai dimuat, atau ResizeObserver berjalan).
   - Di Safari/Firefox, peta pergeseran tidak dibuat karena tidak dipakai (hanya peta kilau).
2. **Server mengompres teks** (`server/app.py`): HTML, CSS, JS, dan balasan JSON dikirim dengan gzip bila browser mendukung (ukurannya turun sekitar 60-75%). Stream audio tidak disentuh. Lihat header `Content-Encoding: gzip`.
3. **Font Inter tidak lagi menghambat tampilan awal** (`html/music-audius.html`): stylesheet Google Fonts dimuat tanpa memblokir render (media print lalu diganti all), dan bobot 800 yang tidak dipakai dihapus.
4. **Penulisan ke layar lebih hemat** (`html/music-audius.js`): `draw()` hanya memperbarui DOM bila nilai berubah, sehingga event waktu audio yang datang beberapa kali per detik tidak menulis ulang progres, waktu, dan aria berulang-ulang.
5. **Cover lebih ringan** (`html/music-audius.js`): kartu, daftar, mini player, dan sheet memakai cover 320px (`=w320-h320-l90-rj`); cover 544px tetap dipakai di pemutar penuh.
6. **Versi file naik ke `?v=63`** pada CSS dan JS.
- Gaya, tata letak, warna, dan perilaku UI tidak diubah.

## Putaran 8: halaman About Us lebih ringan
- `html/liquid-glass.js`: halaman Teman/About Us (`friends`) kini memakai kaca buram CSS biasa (`blur(14px) saturate(1.8) brightness(.7)`) alih-alih filter SVG penuh layar (blur 14 + 3 displacement map + 2 blend + saturate per bingkai). Gradien latar, peta kilau tepi, dan transisi geser tetap sama; yang hilang hanya refraksi/pembelokan tepi yang nyaris tak terlihat di layar penuh. Peta pergeseran juga tidak dibuat untuk halaman ini, sehingga saat dibuka jauh lebih cepat.

## Liquid glass + tema otomatis
- Liquid glass dipasang dengan nilai tetap di `html/liquid-glass.js`.
- Warna situs diambil dari gambar tema (`html/theme.js`).
- Tulisan "Tema" di bawah ikon palet dihapus.
