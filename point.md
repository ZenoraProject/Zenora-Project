# point.md — ZenoraProject
Terakhir diperbarui: 13 Desember 2026

## Cara lanjut di akun lain
Lampirkan file ini + `index.html` dan `admin.html` (versi terakhir) ke chat baru, lalu tulis: "Lanjutkan project ZenoraProject dari catatan ini."

## Preferensi kerja
- Setiap poin diskusi dicatat di `point.md`, terutama sesaat sebelum limit token, supaya bisa diunduh dan dilanjutkan di akun lain

## Ringkasan project
- Nama: ZenoraProject
- Jenis: website toko yang menjual plugin untuk berbagai software
- Stack: GitHub + Vercel (static site) + Supabase (sudah dipakai untuk admin)
- Gaya: simpel, minimalis, layout tidak ribet, tetap informatif

## Referensi desain
- Brand identity "QDT": background hitam pekat, huruf putih raksasa, tagline besar kiri bawah
- Label kecil uppercase di bagian atas (kiri / tengah / kanan)
- Mockup HP dengan pola cincin
- Warna hijau/teal di referensi diganti biru biasa (aksen `#3d7bff`)

## Permintaan / keputusan
- Butuh: Hero Image, Product card, deskripsi produk, keranjang, dan elemen pendukung lain
- Feedback versi 1: sudah oke tapi kurang elegan, minta ditambah motion/animasi
- Semua file dalam bentuk siap download

## Status index.html (Versi 2, single file, tanpa library)
- Intro loader 000–100, wordmark "ZENORA." naik per huruf
- Hero: mockup HP melayang dengan parallax, cincin berputar, tagline dengan kata serif italic biru (workflow.)
- Marquee kata-kata (Simple, Minimal, Precise, dst.)
- Filter software + grid product card
- Modal detail produk (deskripsi, fitur, versi, kompatibilitas)
- Keranjang (drawer, localStorage), toast
- Checkout sementara lewat WhatsApp
- Section prinsip + CTA "Butuh plugin yang custom?" + footer
- Kursor kustom, tombol magnetik, navbar hilang saat scroll turun, grain tipis
- Mendukung prefers-reduced-motion, responsif mobile

## Yang harus diedit
- `CONFIG.whatsapp` → ganti `62XXXXXXXXXX` dengan nomor asli
- Array `PRODUCTS` masih contoh (Chaser4D, Face_CTRL, AutoRig4D, Measurements 4D); akan digantikan data dari Supabase
- Email `hello@zenoraproject.com` → ganti dengan email asli

## Admin v2 (13 Desember 2026)
- Login admin sudah berhasil
- `admin.html` didesain ulang: kartu produk, panel edit, tab settings, notifikasi

## Sesi 13 Desember 2026 (lanjutan)
- Target: `index.html` menampilkan produk dari Supabase
- Status: menunggu `index.html` dan `admin.html` versi terakhir (belum dilampirkan)

## Cara deploy
1. Upload `index.html` (dan `admin.html`) ke repo GitHub
2. Vercel: Add New → Project → pilih repo → Deploy

## Rencana lanjutan
- Supabase: order, login pembeli, Storage untuk file plugin
- Payment gateway: Midtrans/Xendit (Indonesia) atau Lemon Squeezy/Gumroad (internasional, ada license key)
- Ganti thumbnail gradient dengan screenshot/render plugin asli
- Domain sendiri lewat Vercel

## Revisi pending
- (kosong)

## Admin v3: per kategori (13 Desember 2026)
- Permintaan: admin dikelompokkan per kategori, simpel dan keren
- `admin.html` baru: section per kategori, chip filter + jumlah, pencarian, "+ Tambah" per kategori, panel edit, hapus, status Tampil/Draft
- Sudah dites di mode demo (tambah produk, panel edit, lebar HP tanpa overflow). Koneksi Supabase asli BELUM dites
- Harus diisi: `CONFIG.url`, `CONFIG.key` (anon/publishable saja), `CONFIG.table`, salin dari admin.html lama
- Kalau kolom kategori belum ada: `alter table products add column category text;`
- Nama kolom dideteksi otomatis; kalau tabel masih kosong, dipakai: name, category, price, description, features, version, compatibility, active
- Berikutnya: `index.html` membaca produk dari Supabase (perlu file index.html terakhir), cek policy RLS

## Admin v4: C4D saja + kategori, teks web, kontak (13 Desember 2026)
- Keputusan: untuk sekarang hanya jual plugin Cinema 4D. Kategori = jenis plugin (contoh: Rigging, Animation, Utility)
- Gaya tetap original (hitam + biru). `admin.js` dari web lain (from.luve) hanya referensi fitur, kodenya tidak disalin
- `admin.html` tab: Produk, Kategori (tambah/edit/hapus/urutan), Teks Web, Kontak (IG dll, tambah/edit/hapus/urutan)
- Database: `setup.sql` (tabel products, categories, contacts, settings + RLS). Ganti `GANTI_EMAIL_ADMIN` dulu
- Kolom products yang dipakai: name, category, price, description, features, version, compatibility, active
- Kunci settings: tagline, hero_desc, about, cta, footer
- Sudah dites: mode demo, database tiruan, dan setup.sql di Postgres lokal. Supabase asli BELUM dites
- BELUM: `index.html` membaca data ini (urutan kategori, teks, kontak). Perlu file index.html terakhir

## Revisi (13 Desember 2026)
- Edit di admin tidak lagi panel samping, sekarang jendela di tengah layar
- Perubahan admin belum muncul di toko karena index.html belum disambungkan. Menunggu file index.html terakhir

## Toko v3 + foto plugin (13 Desember 2026)
- Permintaan: kategori jadi tab terpisah, link tanpa #, layout dan gambar diperbaiki
- index.html yang online (dipakai sebagai dasar) berbahasa Inggris dan punya admin lokal #admin: admin lokal itu DIHAPUS, diganti admin.html
- Halaman: /, /plugins, /plugins/<kategori>, /plugin/<nama>, /faq, /contact
- File deploy (semua di root repo): index.html, admin.html, config.js, vercel.json
- url + anon key Supabase sekarang hanya di config.js
- Foto plugin dan gambar utama diunggah dari admin (bucket Storage "images")
- Nomor WhatsApp checkout diisi di admin > Teks Web
- setup.sql diperbarui (kolom image + bucket): jalankan lagi
- Belum dites di Supabase dan Vercel asli
