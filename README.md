# SILAPOR SAMPAH (Sistem Lapor dan Pemantauan Pengangkutan Sampah)
### Dinas Lingkungan Hidup Kabupaten Kuningan

[![Next.js](https://img.shields.io/badge/Next.js-16.4-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database%20%26%20Auth-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![Leaflet](https://img.shields.io/badge/Leaflet-Realtime%20Maps-199900?style=for-the-badge&logo=leaflet)](https://leafletjs.com/)

Aplikasi web modern, mobile-first, dan responsif (320–1920 px) yang dikembangkan untuk **Dinas Lingkungan Hidup (DLH) Kabupaten Kuningan** guna memudahkan masyarakat melaporkan TPS yang belum diangkut secara transparan, serta mengoptimalkan operasional dan pemantauan penugasan armada pengangkutan sampah secara realtime.

> [!WARNING]
> **Status: Dalam Pengembangan (Development).** Fitur inti sudah tersedia, tetapi aplikasi belum diuji penuh untuk produksi. Beberapa bagian masih dalam proses verifikasi (misalnya integrasi penyimpanan foto IDrive e2 dan pengujian UAT lanjutan). Jangan gunakan untuk data operasional nyata sebelum seluruh UAT dinyatakan lulus.

---

## Daftar Isi

- [Pembaruan Terbaru (11 Desember 2026)](#pembaruan-terbaru-11-desember-2026)
- [Peran & Fitur Utama](#-peran--fitur-utama)
- [Tumpukan Teknologi](#-tumpukan-teknologi)
- [Struktur Proyek](#-struktur-proyek)
- [Prasyarat & Instalasi](#-prasyarat--instalasi)
- [Environment Variables](#-environment-variables)
- [Daftar Perintah (NPM Scripts & UAT)](#-daftar-perintah)
- [Panduan Singkat Pengguna per Peran](#-panduan-singkat-per-peran)
- [Checklist Keamanan & Proteksi Sistem](#-checklist-keamanan)
- [Panduan Deployment ke Vercel](#-panduan-deployment-ke-vercel)
- [Pertanyaan Terbuka untuk DLH Kuningan](#-pertanyaan-terbuka-untuk-dlh)

---

## Pembaruan Terbaru (11 Desember 2026)

### Pelacakan GPS dan riwayat rute

- Sopir mengirim titik GPS valid dengan batas interval 5 detik. Aplikasi menyaring akurasi di atas 35 meter, lonjakan kecepatan di atas 130 km/jam pada segmen yang tersambung, serta jitter saat kendaraan diam agar jarak tidak bertambah karena pergeseran sinyal.
- Server memeriksa titik terakhir perjalanan untuk menolak lonjakan setelah sopir memuat ulang halaman. Waktu pengukuran GPS tersimpan pada `direkam_at`, sehingga keterlambatan unggahan tidak mengubah interval antar titik. Aktifkan waktu otomatis pada perangkat; server menerima waktu sensor hingga 5 menit di belakang atau 30 detik di depan waktu server.
- Kabid melihat riwayat berdasarkan tanggal WIB. Setiap perjalanan memiliki jejak terpisah, termasuk saat satu armada melakukan beberapa perjalanan pada hari yang sama. Jeda lebih dari 60 detik memutus garis agar peta tidak menghubungkan bagian rute yang kehilangan sinyal.
- Peta memakai bentuk metadata yang sama untuk data awal dan pembaruan realtime. Saat Kabid kembali dari riwayat ke **Live**, peta memilih armada yang tersedia dan menampilkan kembali garisnya.
- Halaman perjalanan sopir menampilkan jarak, kecepatan, dan elevasi bila tersedia. Ringkasan di halaman ini dimulai ulang saat pelacak dimuat ulang; titik yang sudah tersimpan tetap tersedia pada riwayat Kabid.

GPS memerlukan izin lokasi dan halaman perjalanan tetap terbuka. Browser tidak menjamin pencatatan saat halaman ditutup atau dihentikan di latar. Ketelitian jejak mengikuti GPS perangkat; aplikasi tidak mencocokkan titik ke jaringan jalan.

### Jadwal Armada Kabid

- Menu **Jadwal Armada** berada di sebelah kiri **Pemantauan**, pada `/kabid/jadwal`, untuk Kabid dan Admin.
- Tab **Senin, Selasa, Rabu, Kamis, Jumat, Sabtu, dan Minggu** menampilkan hari dalam pekan tanggal pilihan. Saat membuka halaman tanpa filter tanggal, hari ini menurut WIB langsung aktif.
- Pemilih tanggal dan tombol **Hari Ini** tetap tersedia. Jadwal menampilkan TPS/lokasi, plat dan jenis armada, pengemudi, serta sesi pagi/siang dari jadwal mingguan dan tahun yang sesuai.
- Pengguna HP melihat kartu jadwal; pengguna tablet dan desktop melihat tabel.

### Catatan validasi Galeri

- Saat berpindah foto melalui tombol, panah keyboard, swipe, atau membuka ulang pratinjau, Kabid melihat catatan tersimpan milik foto tujuan atau kolom kosong. Draft foto sebelumnya tidak ikut berpindah.
- Pilihan foto mengikuti ID. Jika foto keluar dari hasil filter setelah validasi dan refresh, pratinjau menutup agar catatannya tidak beralih ke foto lain.
- Perpindahan foto menunggu penyimpanan validasi selesai. Panah keyboard di kolom teks tetap berfungsi untuk menyunting catatan.

### Migrasi dan status verifikasi

Migrasi [20261211090649_gps_tracking_metadata.sql](supabase/migrations/20261211090649_gps_tracking_metadata.sql) menambah kolom nullable `accuracy_m`, `speed_mps`, dan `altitude_m` pada `lokasi_armada`, tanpa menghapus atau menulis ulang titik lama.

Pada pemeriksaan 11 Desember 2026, migrasi metadata **belum diterapkan ke Supabase hosted** dan stack Supabase lokal tidak aktif untuk uji migrasi. Aplikasi tetap mendukung skema lama: koordinat dan waktu pengukuran tersimpan, sedangkan penyimpanan metadata sensor memerlukan migrasi tersebut.

| Pemeriksaan terakhir | Hasil |
|---|---|
| `npm test` | 96 tes lulus, termasuk penyaringan GPS, kompatibilitas skema lama/metadata, tanggal WIB, dan catatan foto setelah refresh |
| `npm run lint` | 0 error; 6 warning variabel tidak terpakai yang sudah ada pada modul Admin |
| `npm run build` | Lulus, termasuk pemeriksaan TypeScript |
| Uji browser jadwal | Tab tujuh hari, hari ini WIB, filter tanggal/tahun, akses anonim, dan 10 ukuran layar 320–1920 px lulus |
| Uji browser peta dan Galeri | Filter metadata GPS, kembali ke Live, serta perpindahan catatan foto lulus |
| Baca riwayat GPS hosted | HTTP 200; titik lama tetap terbaca tanpa mengubah data hosted |

Uji GPS pada HP fisik belum dilakukan. Rincian perubahan dan pengujian tersedia pada [desain](docs/superpowers/specs/2026-12-11-gps-riwayat-rute-design.md) dan [rencana implementasi](docs/superpowers/plans/2026-12-11-gps-schedule-gallery.md).

---

## 🚀 Peran & Fitur Utama

Sistem menerapkan **Role-Based Access Control (RBAC)** ketat dengan 4 jenis akses:

### 1. Publik (Masyarakat Kuningan) — Tanpa Akun
- **Buat Aduan Sampah (Layar 04/04b/05)**: Formulir laporan titik sampah dilengkapi foto bukti (kompresi otomatis di klien), deskripsi lokasi, koordinat GPS (opsional), proteksi Cloudflare Turnstile, honeypot, dan rate limit.
- **Kode Tiket Instan**: Tiket acak format `SLP-YYMM-XXXXXXXX` diterbitkan langsung untuk warga.
- **Cek Status Aduan (Layar 06/06b)**: Pantau perkembangan aduan secara transparan beserta catatan tindak lanjut dari petugas DLH.
- **Peta Armada Publik (Layar 03)**: Memantau armada pengangkut yang sedang beroperasi dengan plat nomor disamarkan untuk privasi (`E **** **`) dan pembaruan berkala 15 detik.

### 2. Sopir (Pengemudi Armada Lapangan) — Mobile Priority
- **Dashboard Tugas (Layar 07)**: Memilih unit armada yang berstatus `garasi` (armada `perawatan` otomatis disembunyikan).
- **Perjalanan Aktif (Layar 08)**: Memulai perjalanan via RPC database atomik, mengirim titik GPS valid dengan batas interval 5 detik, melihat ringkasan jarak/kecepatan/elevasi, serta memakai Screen Wake Lock saat tersedia agar layar tetap menyala.
- **Unggah Bukti Lapangan (Layar 09/09b)**: Mengambil foto hasil pengangkutan langsung dari kamera/galeri, kompresi browser otomatis, dan penyimpanan aman ke bucket privat IDrive e2 (S3-compatible).
- **Akhiri Perjalanan (Layar 10)**: Validasi ketat wajib memiliki minimal 1 foto bukti penanganan sebelum perjalanan dapat diakhiri dan status armada kembali ke `garasi`.

### 3. Kepala Bidang (Kabid Pengelolaan Sampah)
- **Jadwal Armada** (`/kabid/jadwal`): Tab Senin–Minggu dengan hari ini WIB sebagai pilihan awal, filter tanggal, dan daftar TPS, armada, pengemudi, serta sesi pengangkutan.
- **Pemantauan Operasional (Layar 11)**: Kartu statistik ringkasan (unit beroperasi, garasi, perawatan, ritasi hari ini, aduan baru), daftar perjalanan aktif, peta armada Realtime, serta riwayat GPS per perjalanan dengan filter tanggal WIB.
- **Galeri Bukti Pengangkutan (Layar 12)**: Grid dokumentasi visual dengan signed URL berumur pendek (≤ 5 menit), filter tanggal, armada, dan sopir, serta modal Lightbox layar penuh dengan swipe dan keyboard. Catatan validasi mengikuti foto yang dipilih.
- **Daftar & Detail Aduan (Layar 13/14)**: Manajemen aduan masuk, filter status dan tanggal, tampilan kartu di HP & tabel di desktop, serta form respon yang otomatis memperbarui status aduan via trigger database.
- **Fitur "Kabari WA" 1-Klik**: Tombol langsung di setiap baris antrean aduan, detail aduan, dan notifikasi pasca-respon untuk mengabari pelapor via WhatsApp Web/App dengan pesan otomatis resmi yang rapi memuat salam resmi DLH Kuningan, kode tiket, status tindak lanjut, catatan petugas, serta tautan pelacakan status warga.
- **Laporan & Ekspor Excel (Layar 15/15b)**: Ekspor rekapitulasi data 2 sheet (*Aduan* dan *Perjalanan & Bukti*) ke format `.xlsx` (ExcelJS), pembatasan 10.000 baris, dan penanganan status error Layar 15b.

### 4. Administrator (DLH Kuningan)
- **Kelola Armada (Layar 16–19)**: CRUD armada kendaraan sampah (Dump Truck, Armroll, Compactor, Pickup, dll.). Plat nomor otomatis kapital dan unik. Penghapusan armada yang memiliki riwayat operasional menerapkan **Soft Delete** (`is_active = false`) agar integritas riwayat tetap utuh.
- **Kelola Pengguna (Layar 20–23)**: CRUD akun petugas lapangan dan pimpinan via Supabase Auth Admin API. Proteksi sistem: Administrator tidak dapat menghapus atau menonaktifkan akun miliknya sendiri.
- **Retensi Data Identitas Warga (UU No. 27/2022 PDP)**: Kebijakan perlindungan privasi otomatis dan manual. Aduan masyarakat yang telah selesai lebih dari 2 tahun secara otomatis (via background cron harian) maupun manual dianonimkan (nama diubah menjadi *Masyarakat (Anonim UU PDP)*, nomor telepon menjadi *080000000000*, dan IP hash dikosongkan) guna memenuhi ketentuan UU Pelindungan Data Pribadi.
- **Audit Logging**: Setiap tindakan administratif (buat/ubah/hapus armada dan akun, serta eksekusi retensi data) dicatat permanen ke tabel `audit_log`.

---

## 🛠 Tumpukan Teknologi

| Lapisan | Teknologi | Keterangan |
|---|---|---|
| **Framework** | Next.js 16.4 (App Router & Turbopack) | Server Components, Server Actions, Route Handlers |
| **Bahasa** | TypeScript 5.9 | Tipe skema database terintegrasi otomatis |
| **Styling** | Tailwind CSS v4 & Lucide Icons | Token warna resmi DLH, mobile-first, fluid layout |
| **Database & Auth** | Supabase (PostgreSQL 17) | RLS, Triggers, Stored Procedures, Realtime Pub/Sub |
| **Peta Digital** | Leaflet & OpenStreetMap | Dynamic import SSR:false, touch gestures, custom marker |
| **Ekspor Berkas** | ExcelJS | Multi-sheet spreadsheet generator dengan limit 10k baris |
| **Validasi & Proteksi** | Zod v4, Cloudflare Turnstile, Sharp/Magic Bytes | Validasi MIME type, anti-bot, IP rate limit |

---

## 📂 Struktur Proyek

```text
SILAPOR-SAMPAH/
├── 0001_init_schema.sql       # Skema awal database PostgreSQL (Prosedur, RLS, Storage)
├── 0002_advisors_fixes.sql     # Index foreign keys & pengerasan search_path
├── 0003_grant_authenticated.sql# Izin eksekusi RPC helper authenticated
├── PRD.md                      # Dokumen Kebutuhan Produk (23 Layar + States)
├── BUILD_GUIDE.md              # Panduan Arsitektur, Endpoint, & UAT
├── RESPONSIVE_SPEC.md          # Spesifikasi Responsif 320–1920 px & DoD
├── MASTER_PROMPT.md            # Workflow Fase 0–8 pengembangan sistem
├── README.md                   # Dokumentasi teknis dan operasional sistem
├── supabase/
│   └── migrations/             # Migrasi skema, termasuk metadata GPS nullable
└── frontend/                   # Aplikasi Next.js App Router
    ├── scripts/                # Skrip pengujian otomatis UAT Fase 1–8
    │   ├── seed-and-test-auth.mjs
    │   ├── test-rls.mjs
    │   ├── test-uat-fase3.mjs
    │   ├── test-uat-fase4.mjs
    │   ├── test-fase5-peta.mjs
    │   ├── test-uat-fase6.mjs
    │   ├── test-uat-fase7.mjs
    │   ├── test-galeri-validasi.mjs # Regresi catatan saat berpindah foto
    │   ├── test-gps-map.mjs        # Metadata GPS & perpindahan riwayat ke Live
    │   └── test-responsive-audit.mjs
    └── src/
        ├── app/
        │   ├── (public)        # Beranda (/), Buat Aduan (/aduan/baru), Cek Status, Peta
        │   ├── sopir/          # Portal Sopir (/sopir, /sopir/perjalanan, bukti, akhiri)
        │   ├── kabid/          # Modul Kabid (jadwal, pemantauan, galeri, aduan, laporan)
        │   ├── admin/          # Modul Admin (kelola armada, kelola pengguna)
        │   ├── login/          # Autentikasi staf & pesan kesalahan generik
        │   └── api/            # Route Handlers (/api/aduan, cek-status, laporan, dll.)
        ├── components/
        │   ├── layout/         # HeaderDLH, Navbar, SopirNav, KabidNav, AdminNav
        │   ├── map/            # Leaflet client wrappers & Realtime tracking
        │   └── ui/             # Button, Input, Select, Textarea, Card, Badge, Dialog, TableCard
        ├── lib/
        │   ├── auth/           # Guard peran (requireRole), email mapping staf
        │   ├── format/         # Helper zona waktu WIB (Asia/Jakarta)
        │   ├── kabid/          # Helper kalender WIB dan pekan jadwal
        │   ├── sopir/          # Jadwal, bukti, penyaringan GPS & metrik rute
        │   ├── supabase/       # Klien browser, server (cookies), & admin (service role)
        │   └── validation/     # Skema validasi Zod & magic bytes gambar
        └── proxy.ts            # Next.js 16 Edge Proxy untuk route protection & role redirection
```

---

## ⚙️ Prasyarat & Instalasi

### 1. Prasyarat
- Node.js versi 20.x atau 22.x+
- NPM atau PNPM
- Proyek Supabase aktif (PostgreSQL 17)

### 2. Langkah Pemasangan
```bash
# Clone repositori
git clone https://github.com/MuhammadRizalNurfirdaus/SILAPOR-SAMPAH.git
cd SILAPOR-SAMPAH/frontend

# Pasang dependensi
npm install

# Buat file konfigurasi lingkungan lokal
cp .env.local.example .env.local
```

### 3. Opsi Supabase Lokal (tanpa cloud, butuh Docker Desktop)
```bash
# Dari root repo
npm run supabase:start      # terapkan migrasi + seed
npm run supabase:status     # salin anon key & service_role key ke frontend/.env.local
node frontend/scripts/seed-and-test-auth.mjs   # buat akun uji lokal admin/kabid/sopir1
npm run dev                 # http://localhost:3002
```

`frontend/.env.local` untuk lokal memakai `NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:54321"`.

---

## 🔑 Environment Variables

Pastikan file `frontend/.env.local` telah terisi:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL="https://<project-ref>.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="<supabase-anon-key>"
SUPABASE_SERVICE_ROLE_KEY="<supabase-service-role-key>" # HANYA DI SERVER, JANGAN DIBOCORKAN!

# Cloudflare Turnstile (Anti-Bot)
NEXT_PUBLIC_TURNSTILE_SITE_KEY="1x00000000000000000000AA" # Kunci testing dummy lokal
TURNSTILE_SECRET_KEY="1x0000000000000000000000000000000AA"

# Hash Salt untuk Anonimisasi IP Pelapor
IP_HASH_SALT="kuningan-silapor-secret-salt-2026"

# IDrive e2 S3-compatible private object storage (server only)
IDRIVE_S3_ENDPOINT="https://s3.ap-southeast-1.idrivee2.com"
IDRIVE_S3_REGION="ap-southeast-1"
IDRIVE_S3_BUCKET="<nama-bucket-fisik>"
IDRIVE_S3_ACCESS_KEY_ID="<private-access-key-id>"
IDRIVE_S3_SECRET_ACCESS_KEY="<private-secret-access-key>"
```

---

## 💻 Daftar Perintah

Jalankan perintah dari folder `frontend`:

```bash
# Menjalankan server development (port 3002)
npm run dev

# Pemeriksaan linter ESLint (wajib 0 error sebelum commit)
npm run lint

# Tes unit dan integrasi, termasuk regresi GPS, jadwal, dan Galeri
npm test

# Kompilasi build produksi Next.js
npm run build

# Menjalankan server produksi
npm run start
```

Skrip `dev`, `lint`, dan `build` memanggil berkas JavaScript CLI melalui Node agar tidak bergantung pada shim executable di `node_modules/.bin`.

### Regresi Browser GPS dan Galeri

Jalankan server pada `http://localhost:3002` dan siapkan berkas `storageState` berisi sesi Kabid/Admin yang masih berlaku. Kedua skrip memakai browser `/usr/bin/brave`; uji Galeri memerlukan minimal dua foto yang sudah ada. Simpan berkas sesi di luar repositori karena berisi cookie autentikasi.

```bash
# Dari folder frontend; ganti path dengan berkas sesi uji Anda
node scripts/test-galeri-validasi.mjs /path/ke/storage-state-kabid.json
node scripts/test-gps-map.mjs /path/ke/storage-state-kabid.json
```

Uji Galeri memeriksa tombol, keyboard, swipe, dan buka ulang pratinjau tanpa mengirim validasi ke database. Uji peta memakai respons GPS simulasi untuk memeriksa penyaringan metadata dan perpindahan riwayat ke Live.

### Eksekusi Pengujian Skenario UAT Otomatis

```bash
# UAT Autentikasi & RLS Database (UAT 5, 6, 16)
node scripts/seed-and-test-auth.mjs
node scripts/test-rls.mjs

# UAT Halaman Publik & Validasi Aduan (UAT 1–4)
node scripts/test-uat-fase3.mjs

# UAT Modul Sopir & Storage Bukti Foto (UAT 7–10)
node scripts/test-uat-fase4.mjs

# UAT Peta Armada & Realtime (Fase 5)
node scripts/test-fase5-peta.mjs

# UAT Modul Kabid, Respon Aduan & Ekspor Excel (UAT 11–12)
node scripts/test-uat-fase6.mjs

# UAT Modul Admin, Soft Delete & Proteksi Diri (UAT 13–15)
node scripts/test-uat-fase7.mjs

# UAT Retensi Data Identitas Warga (Kepatuhan UU No. 27/2022 PDP)
node scripts/test-uupdp-retensi.mjs

# UAT Fitur "Kabari WA" 1-Klik Modul Kabid
node scripts/test-kabari-wa.mjs

# Audit Responsif Matriks 10 Resolusi (320–1920 px Tanpa Overflow)
node scripts/test-responsive-audit.mjs
```

---

## 👥 Panduan Singkat per Peran

### 🔑 Akun dan Login

Pemeriksaan database hosted pada **11 Desember 2026** menemukan **24 akun aktif: 1 Admin, 1 Kabid, dan 22 sopir**. Masing-masing memiliki akun Supabase Auth dan email internal yang sesuai dengan username.

Masukkan **Username** dan **Kata Sandi** pada `/login`. Email internal mengikuti format `username@silapor.local` untuk autentikasi aplikasi.

| Peran | Username | Email Internal Supabase | Hak Akses Rute |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `admin@silapor.local` | `/admin/*` dan `/kabid/*`, termasuk Jadwal Armada |
| **Kepala Bidang (Kabid)** | `kabid` | `kabid@silapor.local` | `/kabid/*` (Jadwal Armada, Pemantauan, Galeri, Aduan, Laporan) |
| **Sopir** | Lihat daftar 22 pengemudi di bawah | `username@silapor.local` | `/sopir/*` (Jadwal, Perjalanan, GPS, Unggah Bukti) |

#### Kata sandi awal pengujian

Skrip [seed-and-test-auth.mjs](frontend/scripts/seed-and-test-auth.mjs) dan [seed-jadwal-2026.mjs](frontend/scripts/seed-jadwal-2026.mjs) mencantumkan password pengujian **`PasswordKuningan2026!`** untuk pembuatan akun. Password akun yang sudah ada dapat berbeda setelah Admin mengubahnya; pemeriksaan daftar akun ini tidak menguji password login. Gunakan password yang diberikan Admin.

Skrip seed pengemudi masih memuat delapan username lama berakhiran `.sopir`. Daftar berikut mengikuti akun hosted yang diperiksa. Untuk mengelola akun yang sudah ada, gunakan menu **Kelola Pengguna**; menjalankan ulang seed dapat membuat akun dengan username lama, dan `seed-and-test-auth.mjs` mengatur ulang password akun uji yang sudah ada.

Akun `sopir1` dan `sopir2` tidak ditemukan pada pemeriksaan hosted tersebut. Untuk pengujian lokal, `seed-and-test-auth.mjs` membuat akun uji `sopir1`.

#### 🚛 Akun Pengemudi Armada (Data Layanan Pengangkutan 2026)

Daftar username, armada, dan status akun berikut sesuai dengan pemeriksaan database hosted pada 11 Desember 2026. Semua pengemudi memiliki peran `sopir` dan akses `/sopir/*`.

| No | Nama Pengemudi | Armada | Jenis | Username | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | IRMAN HADIWIJAYA | `E 8063 Z` | Arm Roll Truck | `irman.hadiwijaya` | Aktif |
| 2 | ASEP SUGIARTO | `E 8040 Z` | Arm Roll Truck | `asep.sugiarto` | Aktif |
| 3 | AMIN | `E 8328 Z` | Arm Roll Truck | `amin` | Aktif |
| 4 | EMAN SARMAN | `E 8124 Z` | Arm Roll Truck | `eman.sarman` | Aktif |
| 5 | URI SYAMSURI | `E 8125 Z` | Arm Roll Truck | `uri.syamsuri` | Aktif |
| 6 | ENGKUS KUSDIANA | `E 8065 Y` | Arm Roll Truck | `engkus.kusdiana` | Aktif |
| 7 | FAJAR ANDRIKA | `E 8037 Y` | Arm Roll Truck | `fajar.andrika` | Aktif |
| 8 | NANO ROMANSYAH | `E 8049 Z` | Dump Truck | `nano.romansyah` | Aktif |
| 9 | NORIS SUSANTO | `E 8005 Z` | Dump Truck | `noris.susanto` | Aktif |
| 10 | MOMON A.R | `E 8007 Z` | Dump Truck | `momon.ar` | Aktif |
| 11 | INDRA | `E 8014 Z` | Dump Truck | `indra` | Aktif |
| 12 | NANA ARYANA | `E 8015 Z` | Dump Truck | `nana.aryana` | Aktif |
| 13 | EDI DARMADI | `E 8019 Z` | Dump Truck | `edi.darmadi` | Aktif |
| 14 | SUARDI | `E 8016 Z` | Dump Truck | `suardi` | Aktif |
| 15 | DURAHIM | `E 8017 Z` | Dump Truck | `durahim` | Aktif |
| 16 | SALMON | `E 8018 Z` | Dump Truck | `salmon` | Aktif |
| 17 | DEDE SANDRIYANTO | `E 8022 Y` | Dump Truck | `dede.sandriyanto` | Aktif |
| 18 | AHMAD NURYANTO | `E 8062 Z` | Dump Truck | `ahmad.nuryanto` | Aktif |
| 19 | DENI SARDENI | `E 8006 Z` | Dump Truck | `deni.sardeni` | Aktif |
| 20 | YAYA | `E 8035 Z` | Dump Truck | `yaya` | Aktif |
| 21 | DIDI OREG | `E 8132 Z` | Dump Truck | `didi.oreg` | Aktif |
| 22 | YUSUF | `E 8131 Z` | Dump Truck | `yusuf` | Aktif |

### 1. Warga / Pelapor (Publik)
1. Buka halaman utama atau klik menu **Buat Aduan**.
2. Unggah foto tumpukan sampah, ketik lokasi patokan yang jelas, isi nama dan nomor telepon Anda.
3. Centang verifikasi Turnstile, lalu klik **Kirim Laporan Aduan**.
4. Simpan **Kode Tiket** yang tampil di layar (misal: `SLP-2611-XXXXXXXX`).
5. Pantau tindak lanjut petugas di menu **Cek Status**.

### 2. Sopir Armada
1. Buka `/login`, masukkan username pengemudi (misal: `irman.hadiwijaya`) dan password dari Admin.
2. Di halaman **Dashboard**, pilih unit armada yang berstatus *Di Garasi*, lalu klik **Mulai Perjalanan**.
3. Aktifkan izin lokasi GPS dan waktu otomatis perangkat. Biarkan halaman perjalanan tetap terbuka selama bertugas; lihat ringkasan jarak, kecepatan, dan elevasi bila tersedia.
4. Saat sampah diangkut, ambil foto pembersihan sampah melalui tombol **Unggah Foto Bukti**.
5. Setelah rute pengangkutan selesai, klik **Akhiri Perjalanan** (wajib minimal ada 1 foto bukti). Unit armada akan otomatis kembali berstatus *Di Garasi*.

### 3. Kepala Bidang (Kabid)
1. Buka `/login`, masukkan akun Kabid (`kabid`).
2. Buka **Jadwal Armada** untuk melihat jadwal hari ini WIB. Pilih tab Senin–Minggu atau tanggal lain untuk memeriksa TPS, armada, pengemudi, dan sesi.
3. Di menu **Pemantauan**, pantau posisi armada dan ritasi harian. Pilih tanggal pada peta untuk melihat riwayat per perjalanan, lalu klik **Live** untuk kembali ke pemantauan aktif.
4. Di menu **Galeri Bukti**, periksa dan validasi foto. Saat berpindah foto, kolom catatan memuat catatan tersimpan foto tujuan atau kosong. Jika foto keluar dari filter setelah validasi, pratinjau menutup.
5. Di menu **Daftar Aduan**, pilih aduan warga yang masuk untuk melihat titik lokasi dan memberikan **Respon Petugas** (ubah status menjadi *Diproses*, *Selesai*, atau *Ditolak*).
6. Di menu **Laporan Excel**, unduh rekapitulasi data periodik untuk evaluasi dinas.

### 4. Administrator
1. Buka `/login`, masuk dengan akun `admin`.
2. Di menu **Armada, Pengguna & Jadwal**, kelola unit truk, akun petugas, serta jadwal pengangkutan (Arm Roll & Dump Truck).
3. Di menu **Data TPS**, kelola daftar resmi TPS dan titik pengangkutan di Kabupaten Kuningan.
4. Di menu **Retensi UU PDP**, pantau dan jalankan pembersihan identitas pelapor lama agar patuh terhadap **UU No. 27 Tahun 2022 (UU PDP)**:
   - **Fungsi**: Menyamarkan nama pelapor (`Masyarakat (Anonim UU PDP)`), nomor kontak (`080000000000`), dan hash IP pada aduan yang sudah selesai melewati batas usia simpan (standar 2 tahun).
   - **Data yang Tetap Aman**: Foto bukti sampah, titik lokasi peta, waktu aduan, dan riwayat penanganan DLH tetap dipertahankan untuk statistik dan laporan tahunan.
   - **Otomatis & Manual**: Berjalan otomatis setiap hari pukul **09:00 WIB** via cron (`/api/cron/retensi`), dan bisa dijalankan manual oleh admin dengan memilih batas usia 1, 2, atau 3 tahun.
5. Semua aktivitas pembuatan, modifikasi data, dan retensi terekam pada audit log sistem.

---

## 🛡 Checklist Keamanan

Aplikasi memenuhi seluruh poin standar keamanan **BUILD_GUIDE §8**:

- [x] **Sign-up publik dimatikan**: Pengguna internal hanya dapat didaftarkan oleh Administrator.
- [x] **Row Level Security (RLS)**: Aktif di 100% tabel database. Pengguna anonim ditolak dari query langsung ke REST API.
- [x] **Zero Service Role Leak**: Secret key `SUPABASE_SERVICE_ROLE_KEY` hanya dieksekusi di server; bundle klien bersih (`grep -rn` terverifikasi 0 bocoran).
- [x] **Keamanan HTTP Headers**:
  - `Content-Security-Policy`: Terkonfigurasi untuk Supabase, endpoint gambar IDrive e2, Cloudflare Turnstile, dan tile OpenStreetMap.
  - `X-Frame-Options: DENY` & `X-Content-Type-Options: nosniff`.
  - `Strict-Transport-Security` (HSTS preload aktif).
- [x] **Validasi File Unggahan**: Pengecekan MIME type dan *magic bytes* biner (`JPEG: FF D8 FF`, `PNG: 89 50 4E 47`, `WebP: RIFF...WEBP`) untuk menangkal file berbahaya yang disamarkan.
- [x] **Signed URL Storage**: Bucket privat IDrive e2; tampilan foto memakai signed URL 5 menit, tautan ekspor Excel berlaku hingga 7 hari.
- [x] **Privasi Data Warga**: Nama dan nomor telepon pelapor dilindungi RLS dan tidak pernah dikirim ke endpoint publik.
- [x] **Audit Responsif Penuh**: Lulus verifikasi Playwright 10 resolusi layar (320–1920 px) tanpa scroll horizontal.

---

## ☁️ Panduan Deployment ke Vercel

1. **Hubungkan Repositori ke Vercel**:
   - Masuk ke dashboard [Vercel](https://vercel.com) dan impor repositori GitHub ini.
   - Atur **Root Directory** ke folder `frontend`.
   - Pilih Framework Preset **Next.js**.
2. **Konfigurasi Environment Variables di Vercel**:
   Tambahkan variabel berikut pada menu *Settings -> Environment Variables*:
    - `NEXT_PUBLIC_SUPABASE_URL`
    - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
    - `SUPABASE_SERVICE_ROLE_KEY` (Tandai sebagai *Secret / Sensitive*)
    - `IDRIVE_S3_ENDPOINT` (endpoint HTTPS, diperlukan saat build untuk CSP dan remote image allowlist)
    - `IDRIVE_S3_REGION`
    - `IDRIVE_S3_ACCESS_KEY_ID` (Tandai sebagai *Secret / Sensitive*)
    - `IDRIVE_S3_SECRET_ACCESS_KEY` (Tandai sebagai *Secret / Sensitive*)
   - `TURNSTILE_SECRET_KEY` (Tandai sebagai *Secret / Sensitive*)
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
   - `IP_HASH_SALT`
3. **Konfigurasi Supabase Project**:
   - Di dashboard Supabase: buka *Authentication -> URL Configuration*.
   - Atur **Site URL** ke domain Vercel Anda (misal: `https://silapor-sampah.kuningankab.go.id`).
   - Tambahkan domain redirect di *Redirect URLs*.
4. **Deploy**: Klik tombol **Deploy**. Aplikasi akan otomatis dikompilasi dan siap digunakan.

---

## ❓ Pertanyaan Terbuka untuk DLH Kabupaten Kuningan

Berikut adalah beberapa poin pertimbangan operasional lanjutan yang diserahkan kepada pihak manajemen DLH Kuningan:
1. ~~**Kebijakan Retensi Data Privasi (UU PDP)**~~: **Telah diimplementasikan penuh** dengan skema pembersihan otomatis via Vercel Cron harian (`0 2 * * *` / 09:00 WIB) dan panel eksekusi manual administrator di `/admin/retensi` dengan batas usia 2 tahun.
2. **Koneksi GPS Lapangan**: Sebagian wilayah pedesaan di Kabupaten Kuningan memiliki kendala sinyal seluler (*blank spot*). Aplikasi telah mendukung toleransi offline di mana sopir tetap dapat mengambil foto dan menyelesaikan tugas dengan peringatan GPS. Apakah diperlukan sinkronisasi antrean offline lokal (*background sync*) jika sopir berada di area tanpa sinyal lebih dari 30 menit?
3. **Struktur Pengelola Akun**: Apakah akun admin master dipegang oleh Tim IT Dinas Kominfo Kuningan atau langsung oleh staf bagian kepegawaian DLH?

---

*Dikembangkan dengan standar kualitas, efisiensi minimalis, dan kepatuhan penuh terhadap spesifikasi teknis Pemerintah Kabupaten Kuningan.*
