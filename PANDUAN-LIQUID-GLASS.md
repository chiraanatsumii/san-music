# Panduan mengatur Liquid Glass

Ada 3 benda yang memakai liquid glass:

| Nama | Apa itu | Kapan terlihat |
|---|---|---|
| `pill` | Kapsul penanda tab (Beranda / Cari / Koleksi) | Selalu |
| `mini` | Bar mini player (bar oranye di atas tab) | Setelah ada lagu |
| `dock` | Bar kontrol mengambang di laptop | Layar laptop (lebar 900px ke atas) saat papan lirik terbuka |

Efek refraksi hanya digambar oleh browser Chromium (Chrome, Edge, Brave, Opera, Samsung Internet). Di Safari / Firefox otomatis jadi kaca buram biasa.

## Arti tiap pengaturan

| Pengaturan | Efek | Rentang | Naikkan jika... |
|---|---|---|---|
| `refraction` | Kekuatan pembelokan di tepi kaca (px). Ini yang paling terasa. | 0 - 80 | Refraksi kurang tajam |
| `bezel` | Lebar tepi lengkung yang membelokkan. Maks. setengah sisi terpendek. | 4 - 60 | Ingin lengkungan lebih lebar/bulat |
| `glass` | Indeks bias kaca. Mengubah bentuk pembelokan (tepi lebih "menumpuk"). | 1 - 2.5 | Ingin tepi lebih dramatis |
| `blur` | Buram latar di dalam kaca. Liquid glass asli: kecil. | 0 - 12 | Teks di bawahnya mengganggu |
| `saturate` | Kepekatan warna latar | 0.5 - 3 | Ingin warna lebih hidup |
| `brightness` | Kecerahan latar | 0.6 - 1.6 | Kaca terlalu gelap/terang |
| `specular` | Kilau garis di tepi | 0 - 1.5 | Ingin tepi lebih berkilau |
| `rim` | Tebal garis kilau (px) | 0.4 - 6 | Ingin kilau lebih tebal |
| `glow` | Pendar lembut di tepi, lebih terang di sisi kena cahaya | 0 - 1.5 | Ingin kaca terasa lebih tebal/berkilau |
| `dispersion` | Dispersi warna: pelangi tipis di tepi seperti kaca asli | 0 - 0.4 | Ingin efek pelangi lebih jelas (0 = mati) |
| `magnify` | Pembesaran isi di bagian tengah (efek lensa) | 0 - 0.5 | Ingin ikon/isi di dalam kaca tampak lebih besar |

Catatan kapsul tab: ikon dan tulisan tab berada DI BAWAH kaca, jadi ikut dibelokkan. Kalau `refraction` / `bezel` terlalu besar, tulisan "Beranda" ikut melengkung dan sulit dibaca; kalau kecil, kapsul tampak datar. Nilai bawaan sudah jalan tengah.

Tips cepat: refraksi lebih tajam = `refraction` naik + `blur` turun (ke 0 - 1) + `bezel` naik.

## Cara 1 (paling mudah di HP): panel geser

1. Buka halaman dengan tambahan `?lg.tune=1` di alamat, contoh `http://192.168.1.x:8080/?lg.tune=1`.
2. Panel muncul di atas layar. Pilih benda kaca di kotak atas (Kapsul tab / Bar mini player / Bar kontrol laptop).
3. Geser slider. Hasilnya langsung terlihat (kapsul tab dan bar tetap terlihat di balik panel; tutup panel kalau terhalang).
4. Untuk bar kontrol laptop: buka dulu pemutar penuh dan papan lirik di mode laptop, lalu buka panel dari alamat yang sama.
5. Tekan **Simpan di HP** agar nilai tetap dipakai di browser itu, atau **Salin nilai** lalu tempel ke file (Cara 3) agar permanen untuk semua perangkat.
6. **Reset** menghapus nilai simpanan dan memuat ulang.

## Cara 2: lewat alamat (tanpa panel)

- Semua kaca: `?lg.refraction=50&lg.blur=0.5`
- Hanya kapsul tab: `?lg.pill.refraction=60`
- Hanya bar mini: `?lg.mini.blur=3`
- Hanya bar laptop: `?lg.dock.specular=1.2`
- Paksa kaca buram biasa (tanpa refraksi): `?lg.mode=blur`

## Cara 3: nilai tetap di file

Buka `html/liquid-glass.js`, cari blok `const targets={...}`. Setiap benda punya `cfg:{...}`. Ubah angkanya, simpan, lalu muat ulang (tidak perlu build):

```js
pill:{ ... cfg:{bezel:13, refraction:15, blur:.3, glass:1.8, saturate:1.7, specular:1, rim:1.8, glow:.8, dispersion:.06, magnify:.06} ...},
mini:{ ... cfg:{bezel:20, refraction:22, blur:1.4, saturate:1.9} ...},
dock:{ ... cfg:{bezel:26, refraction:26, blur:1.6, saturate:1.7, specular:.85} ...},
```

Nilai yang tidak ditulis memakai `defaults` di atasnya. Urutan prioritas: alamat (`?lg.`) > nilai simpanan HP > `cfg` > `defaults`.

## Cara 4: lewat konsol / kode

```js
LiquidGlass.set({refraction:50}, "pill");   // satu benda
LiquidGlass.set({blur:2});                  // semua benda
LiquidGlass.tune();                          // buka panel geser
```

## Warna dan tint kaca (CSS)

Warna isi kaca ada di `music-audius.css`:
- Kapsul tab: `.nav::before` (gradien putih tipis)
- Bar mini: `.mini` (gradien oranye `rgba(255,150,80,.36)`); makin besar angka terakhir, makin pekat oranyenya
- Bar laptop: `.player.lyr-open .dock` (gradien coklat gelap)
- Latar bar tab: `.nav` (`rgba(28,14,7,.4)`) dan buramnya di `.nav::after` (`blur(3px)`). Kapsul hanya bisa membelokkan apa yang ada di belakangnya, jadi makin tembus bar tab, makin terlihat refraksinya.

## Kalau tidak terlihat berubah

- Pastikan server dijalankan ulang dan halaman dimuat ulang (versi file `?v=33`).
- Buka `/liquid-glass.js` di browser; kalau tidak muncul, server membaca folder lama.
- Refraksi hanya terlihat jika ada isi yang berwarna/bergambar di belakang kaca. Di atas latar polos gelap efeknya nyaris tidak tampak. Scroll daftar lagu di belakang bar untuk melihatnya.
