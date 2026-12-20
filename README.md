# SILAPOR SAMPAH (Sistem Lapor dan Pemantauan Pengangkutan Sampah)

Dinas Lingkungan Hidup Kabupaten Kuningan

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.3-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-2.119.0-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![MapLibre GL](https://img.shields.io/badge/MapLibre_GL-6.22.0-396CB0?style=for-the-badge)](https://maplibre.org/)

Aplikasi web untuk aduan TPS, jadwal pengangkutan, pelacakan armada, bukti foto, dan laporan operasional DLH Kabupaten Kuningan. Antarmuka berbahasa Indonesia, memakai waktu WIB, dan dirancang untuk layar 320 sampai 1920 px.

> [!NOTE]
> **Status verifikasi (20 Desember 2026):** `tsc --noEmit` lolos tanpa error dan `npm test --prefix frontend` lulus **581/581** tes unit (`0` gagal). Penerapan UAT lapangan dan tinjauan keamanan produksi tetap diperlukan sebelum rilis resmi; lihat [status verifikasi](#migrasi-dan-status-verifikasi) dan [batasan](#batasan-dan-keputusan-dlh).

---

## Daftar isi

- [Pembaruan terbaru, 16–20 Desember 2026](#pembaruan-terbaru-1620-desember-2026)
- [Dokumen perancangan](#dokumen-perancangan)
- [Peran dan fitur utama](#peran-dan-fitur-utama)
- [Tumpukan teknologi](#tumpukan-teknologi)
- [Struktur proyek](#struktur-proyek)
- [Prasyarat dan instalasi](#prasyarat-dan-instalasi)
- [Konfigurasi lokal](#konfigurasi-lokal)
- [Perintah dan pengujian](#perintah-dan-pengujian)
- [Akun dan panduan pengguna](#akun-dan-panduan-pengguna)
- [Keamanan dan privasi](#keamanan-dan-privasi)
- [Deployment ke Vercel](#deployment-ke-vercel)
- [Batasan dan keputusan DLH](#batasan-dan-keputusan-dlh)

---

## Pembaruan terbaru, 16–20 Desember 2026

- **Retensi Otomatis Aduan (> 7 Hari):** `hapusAduanLebihSeminggu` berjalan otomatis pada daftar aduan Kabid (`/kabid/aduan`) serta halaman & API **Cek Status Aduan** (`/cek-status`, `/api/cek-status`), menghapus data aduan dan foto privat yang berumur lebih dari 7 hari.
- **Pembatasan Aduan per TPS per Hari (WIB):** Warga tetap dapat melaporkan TPS yang sama kembali pada hari berbeda (maksimal 1 aduan per TPS per hari kalender WIB).
- **Urutan Navbar Publik Terbaru:** Urutan menu pada [Navbar.tsx](frontend/src/components/layout/Navbar.tsx) diseragamkan menjadi **Beranda → Jadwal Armada → Peta Armada → Buat Aduan → Cek Status Aduan**.
- **Penyesuaian Rate Limit (`proxy.ts`):** Batas *sliding window* Upstash Redis dinaikkan menjadi **180 req/menit** untuk `/api` dan **30 req/menit** untuk `/login` agar redirect keluar/refresh tidak memicu HTTP 429.
- **Perbaikan Jadwal & Checkpoint Sopir:** Urutan **Jadwal Saya** dimulai dari hari ini (dengan label `Hari ini (Selesai)` bila semua TPS hari ini sudah selesai dan bagian `Jadwal berikutnya:` terpisah). Halaman perjalanan & unggah bukti menampilkan *checkpoint* status TPS sudah diangkut. Pemeriksaan radius 200 m koordinat garasi sementara dinonaktifkan dengan syarat GPS tetap wajib aktif.
- **Skeleton Loader Navigasi:** Penambahan `RouteSkeletonGuard.tsx` dan berkas `loading.tsx` pada segmen utama (`app/`, `admin/`, `sopir/`, `kabid/`).
- **Dokumen Revisi & Pengujian Terbaru (`revisi/`):** Pembaruan Skenario (termasuk *checkpoint* UC-09), Activity Diagram 16 (`Menyusun laporan bulanan (.xlsx)` → `Menyediakan laporan bulanan (.xlsx)` → `Menampilkan hasil ekspor` → `Melihat hasil ekspor` → `Mengunduh laporan bulanan`), penyeragaman header swimlane menjadi **`Sistem`**, **White Box Testing** modul Pemantauan ([White_Box_Testing_SILAPOR_SAMPAH.docx](revisi/White_Box_Testing_SILAPOR_SAMPAH.docx)), dan lanjutan wireframe `Gambar 4.4.63–4.4.72` ([Wireframe_Lanjutan_4.4.63_sd_4.4.72.docx](revisi/Wireframe_Lanjutan_4.4.63_sd_4.4.72.docx)).
- **Peta Open-Source MapLibre GL JS:** Peta publik (`/peta`) dan pemantauan Kabid (`/kabid`) menggunakan **MapLibre GL JS 6.22.0** dengan *basemap* OpenFreeMap / OpenStreetMap, pelacakan posisi *realtime*, serta riwayat lintasan rute GPS (`LineString`) per perjalanan berdasarkan tanggal WIB.
- **Telemetri GPS Lengkap:** Tabel `lokasi_armada` menyimpan `accuracy_m`, `altitude_m`, dan `speed_mps` untuk memfilter *jitter* dan menampilkan metrik jarak, kecepatan, serta elevasi pada portal Sopir.
- **Notifikasi Pop-up Konsisten (17 Use Case):** Penambahan komponen `QueryAlert` dan penyelarasan `<Alert>` di seluruh alur (Login, Logout, Mulai Perjalanan, Akhiri Perjalanan, Unggah Bukti, CRUD Admin, Respon Aduan, Galeri, dan Ekspor Excel).
- **Kesesuaian Tunnel & Produksi (`next.config.ts`):** `experimental.serverActions.allowedOrigins` telah dikonfigurasi untuk domain lokal dan *tunnel* (`localhost:3002`, `127.0.0.1:3002`, `*.trycloudflare.com`, `*.devtunnels.ms`, `*.asse.devtunnels.ms`) agar tidak memicu `Invalid Server Actions request.`.
- **Dokumen Perancangan Terbaru:** Seluruh 17 *use case* pada [skenariousecase.docx](skenariousecase.docx), [activityusecase.docx](activityusecase.docx) (1 diagram = 1 halaman penuh dengan `Tersimpan di database`), [classdiagram.docx](classdiagram.docx), [sequencediagram.docx](sequencediagram.docx), serta paket siap tempel [Pembaruan_Bab_IV_4.4.3_sd_4.4.6_SILAPOR_SAMPAH.docx](Pembaruan_Bab_IV_4.4.3_sd_4.4.6_SILAPOR_SAMPAH.docx) telah diselaraskan.

### Dokumen dan alur operasional (13–16 Desember 2026)

- Skenario, activity, dan sequence memakai ID UC-01 sampai UC-17. Sequence mencakup 431 pesan dan pemetaan 446 aktivitas, dengan partisipan aktor, Sistem, serta Database. Tautan seluruh format tersedia pada [dokumen perancangan](#dokumen-perancangan).
- Sopir memakai navigasi **Beranda**, **Jadwal Saya**, dan **Perjalanan**. Aplikasi memeriksa ulang GPS saat tombol mulai ditekan, memeriksa penugasan dan sesi WIB, serta menolak perjalanan baru bila seluruh TPS hari itu sudah selesai.
- Pelacak GPS berada pada layout Sopir agar tetap terpasang saat berpindah ke unggah bukti atau akhiri perjalanan. Setelah halaman dimuat ulang, pelacak memulihkan metrik dan titik acuan dari riwayat tersimpan sebelum mengirim posisi berikutnya.
- Form laporan mengirim beberapa lokasi dan biaya BBM dalam satu permintaan. Penyimpanan laporan dan validasi bukti terkait memakai satu transaksi; pengiriman ulang dengan ID yang sama tidak menggandakan laporan. Penerapan migrasi terkait tetap diperlukan.
- Ekspor membaca data per halaman sampai batas 10.000 baris, memakai periode WIB, dan menyertakan Aduan pada ekspor gabungan. Form ekspor menyediakan pilihan sopir dan rentang tanggal.
- Admin mengelola Armada, TPS, Pengguna, Jadwal, dan Sopir dalam menu Kelola Data. Perubahan username menyelaraskan email login; password baru pada Ubah Pengguna bersifat opsional dan minimal delapan karakter bila diisi.

### Pelacakan GPS dan riwayat rute

- Sopir mengirim titik GPS valid dengan batas interval 5 detik. Aplikasi menyaring akurasi di atas 35 meter, lonjakan kecepatan di atas 130 km/jam pada segmen yang tersambung, serta jitter saat kendaraan diam agar jarak tidak bertambah karena pergeseran sinyal.
- Server memeriksa titik terakhir perjalanan untuk menolak lonjakan setelah sopir memuat ulang halaman. Aplikasi menyimpan waktu pengukuran GPS, sehingga keterlambatan unggahan tidak mengubah interval antar titik. Aktifkan waktu otomatis pada perangkat; server menerima waktu sensor hingga 5 menit di belakang atau 30 detik di depan waktu server.
- Kabid melihat riwayat berdasarkan tanggal WIB. Setiap perjalanan memiliki jejak terpisah, termasuk saat satu armada melakukan beberapa perjalanan pada hari yang sama. Jeda lebih dari 60 detik memutus garis agar peta tidak menghubungkan bagian rute yang kehilangan sinyal.
- Peta memakai bentuk metadata yang sama untuk data awal dan pembaruan realtime. Saat Kabid kembali dari riwayat ke **Live**, peta memilih armada yang tersedia dan menampilkan kembali garisnya.
- Halaman sopir menampilkan jarak, kecepatan, dan elevasi bila tersedia. Ringkasan dipulihkan dari seluruh halaman riwayat GPS, termasuk perjalanan dengan lebih dari 1.000 titik. Kegagalan pembacaan menampilkan peringatan dan percobaan ulang.

GPS memerlukan izin lokasi dan portal Sopir tetap terbuka. Pelacak meminta Screen Wake Lock bila tersedia agar layar tetap menyala. Browser tidak menjamin pencatatan saat halaman ditutup atau dihentikan di latar. Ketelitian jejak mengikuti GPS perangkat; aplikasi tidak mencocokkan titik ke jaringan jalan.

### Jadwal armada dan TPS

- Menu **Jadwal Armada** berada di sebelah kiri **Pemantauan**, untuk Kabid dan Admin.
- Tab **Senin, Selasa, Rabu, Kamis, Jumat, Sabtu, dan Minggu** menampilkan hari dalam pekan tanggal pilihan. Saat membuka halaman tanpa filter tanggal, hari ini menurut WIB langsung aktif.
- Pemilih tanggal dan tombol **Hari Ini** tetap tersedia. Pada halaman Kepala Bidang, jadwal memuat TPS, pelat nomor, jenis armada, pengemudi, dan sesi pengangkutan.
- Pengguna HP melihat kartu jadwal; pengguna tablet dan desktop melihat tabel.
- Masyarakat dapat membuka **Jadwal Armada** tanpa login untuk melihat TPS, jenis armada, dan sesi pada tanggal pilihan. Halaman publik tidak menampilkan pelat nomor atau nama pengemudi. Sopir melihat penugasan pribadinya pada **Jadwal Saya**. Admin menghubungkan akun Sopir, master Sopir, armada, TPS, hari, dan sesi.
- Sesi Pagi berlangsung 06.00 sampai sebelum 11.00 WIB, Siang 11.00 sampai sebelum 16.00 WIB. Sesi kedua opsional; pengangkutan mingguan menghitung hari per TPS tanpa menggandakan dua sesi pada hari yang sama.
- Nama TPS mendukung hingga 250 karakter; kecamatan dan penanda Container opsional. Aduan baru memerlukan TPS aktif yang belum memiliki aduan Baru atau Diproses.

### Catatan validasi galeri

- Saat berpindah foto melalui tombol, panah keyboard, swipe, atau membuka ulang pratinjau, Kabid melihat catatan tersimpan milik foto tujuan atau kolom kosong. Draft foto sebelumnya tidak ikut berpindah.
- Pilihan foto mengikuti ID. Jika foto keluar dari hasil filter setelah validasi dan refresh, pratinjau menutup agar catatannya tidak beralih ke foto lain.
- Perpindahan foto menunggu penyimpanan validasi selesai. Panah keyboard di kolom teks tetap berfungsi untuk menyunting catatan.

### Migrasi dan status verifikasi

Migrasi mencakup metadata GPS, penyimpanan laporan dalam satu transaksi, serta validasi penugasan dan sesi perjalanan. Pengelola perlu memeriksa kesiapan penerapannya pada lingkungan tujuan sebelum memakai fitur terkait. Kelulusan build tidak menggantikan pengujian integrasi database.

Retensi manual dan otomatis pada aplikasi ditunda menunggu keputusan DLH. Pengelola perlu menyelaraskan penerapan kebijakan tersebut pada lingkungan tujuan. Seluruh perubahan skema proyek tetap melalui berkas di `supabase/migrations/`.

| Pemeriksaan | Hasil verifikasi terakhir (16 Desember 2026) |
|---|---|
| `tsc --noEmit -p frontend/tsconfig.json` | Lulus tanpa error. |
| `npm test --prefix frontend` | **523/523** tes lulus (`0` gagal, `0` dilewati). |
| `npm run build --prefix frontend` | Lulus kompilasi Next.js 16.4.6 (Turbopack) dan membangun seluruh 18 rute aplikasi. |
| Dokumen UML & Skenario | 17 *use case* lengkap pada `skenariousecase.docx`, `activityusecase.docx` (17 halaman A4), `classdiagram.docx`, `sequencediagram.docx`, dan `Pembaruan_Bab_IV_4.4.3_sd_4.4.6_SILAPOR_SAMPAH.docx`. |

Uji browser dan lapangan tidak diulang dalam pembaruan dokumentasi ini. Catatan browser 11 Desember mencakup jadwal, metadata peta, kembali ke Live, galeri, dan ukuran layar 320 sampai 1920 px; hasil tersebut bukan UAT produksi terbaru. Rincian GPS tersedia pada [desain](docs/superpowers/specs/2026-12-11-gps-riwayat-rute-design.md) dan [rencana implementasi](docs/superpowers/plans/2026-12-11-gps-schedule-gallery.md).

---

## Dokumen perancangan

| Dokumen | Berkas |
|---|---|
| Kebutuhan produk | [PRD](PRD.md), [panduan implementasi](BUILD_GUIDE.md), [spesifikasi responsif](RESPONSIVE_SPEC.md), [workflow pengembangan](MASTER_PROMPT.md) |
| Diagram use case | [Hubungan aktor dengan 17 use case](usecase.jpeg) |
| Skenario 17 use case | [Word](skenariousecase.docx) |
| Wireframe UC-07 | [Jadwal Masyarakat, Sopir, dan Kepala Bidang](docs/wireframe/Wireframe-SILAPOR-SAMPAH.docx) (Gambar 6, 7, 18, 19, dan 30) |
| Wireframe UC-16 | [Laporan bulanan Kepala Bidang Pengelolaan Sampah](docs/wireframe/Wireframe-SILAPOR-SAMPAH.docx) (Gambar 31) |
| 17 diagram aktivitas, 32 halaman cetak | [Word](activityusecase.docx), [PDF](activityusecase.pdf), [draw.io](activityusecase.drawio), [ZIP PNG/SVG](activityusecase-gambar.zip) |
| Class diagram | [Word](classdiagram.docx), [PDF](classdiagram.pdf), [draw.io](classdiagram.drawio), [PNG](classdiagram.png), [SVG](classdiagram.svg), [ZIP](classdiagram-gambar.zip) |
| Tampilan class dengan rincian database | [draw.io](classdiagram-database.drawio), [PNG](classdiagram-database.png), [SVG](classdiagram-database.svg) |
| Sequence diagram | [Word](sequencediagram.docx), [PDF](sequencediagram.pdf), [draw.io](sequencediagram.drawio), [ZIP 17 PNG + 17 SVG](sequencediagram-gambar.zip) |
| Keterlacakan sequence | [Pemetaan skenario, aktivitas, operasi class, dan sumber kode](keterlacakan-sequence.md) |
| Model dan laporan terdahulu | [Model `.mdl`](perancangan.mdl), [laporan kerja praktek](<LAPORAN KERJA PRAKTEK.pdf>), [catatan instalasi awal](framework.md) |

Dokumen kebutuhan dan model terdahulu memuat sebagian rancangan awal. Untuk perilaku aplikasi saat ini, periksa kode, migrasi, dan status verifikasi di README ini. Model `.mdl` tidak diperbarui pada revisi sequence.

### Daftar use case

| ID | Nama use case | Aktor |
|---|---|---|
| UC-01 | Login Sistem | Admin, Sopir, Kepala Bidang |
| UC-02 | Kelola Data Armada | Admin |
| UC-03 | Kelola Data Pengguna | Admin |
| UC-04 | Kelola Data Sopir | Admin |
| UC-05 | Kelola Data TPS | Admin |
| UC-06 | Kelola Data Jadwal | Admin |
| UC-07 | Melihat Jadwal Armada | Sopir, Kepala Bidang, Masyarakat |
| UC-08 | Memulai Perjalanan Armada (Rute Garasi) | Sopir |
| UC-09 | Mengunggah Foto TPS yang Sudah Diangkut | Sopir |
| UC-10 | Mengakhiri Perjalanan Armada (Kembali ke Garasi) | Sopir |
| UC-11 | Menyampaikan Aduan Lokasi Sampah | Masyarakat |
| UC-12 | Melihat Hasil Respon Aduan | Masyarakat |
| UC-13 | Memantau Posisi Armada dan Status Pengangkutan | Kepala Bidang, Masyarakat |
| UC-14 | Memeriksa Foto Bukti Pengangkutan | Kepala Bidang |
| UC-15 | Menerima dan Merespon Aduan Masyarakat | Kepala Bidang |
| UC-16 | Membuat Laporan Bulanan dan Ekspor Excel (.xlsx) | Kepala Bidang Pengelolaan Sampah |
| UC-17 | Logout Sistem | Admin, Sopir, Kepala Bidang |

Kepala Bidang pada tabel merujuk Kepala Bidang Pengelolaan Sampah. Dalam rancangan UC-16, hanya Kepala Bidang yang membuat dan mengekspor laporan. Pilihan bulan dan tahun mencakup tanggal pertama hingga terakhir bulan tersebut dalam WIB, untuk satu atau semua sopir.

Aplikasi saat ini masih mengizinkan Admin mengakses laporan dan memilih rentang tanggal. Rincian implementasi di bawah menjelaskan perilaku aplikasi yang berjalan.

### Membaca sequence diagram

Setiap diagram menampilkan aktor, Sistem, dan Database. Sistem merangkum antarmuka, autentikasi, GPS, penyimpanan foto, validasi, serta ekspor; interaksi penyimpanan data aplikasi berlangsung antara Sistem dan Database. Kondisi seperti `[Tambah]`, `[Ubah]`, dan `[Hapus]` menentukan jalur yang dipilih. Jalur kegagalan berlaku pada titik yang gagal dan tidak dilanjutkan setelah jalur berhasil.

Nama partisipan tidak memakai awalan titik dua. Diagram memakai lifeline vertikal putus-putus dan tidak memiliki kalimat pemisah atau judul atas; caption Word/PDF dan nama halaman draw.io menunjukkan use case. Word/PDF memakai A3 portrait, dengan diagram panjang bersambung tanpa mengulang kotak partisipan. Arsip gambar mempertahankan 17 diagram utuh serta salinan draw.io dan matriks keterlacakan.

---

## Peran dan fitur utama

Ada tiga peran akun internal, `sopir`, `kabid`, dan `admin`, serta akses publik tanpa akun.

### 1. Publik tanpa akun

- **Buat Aduan Sampah**: Pilih TPS aktif yang belum memiliki aduan Baru/Diproses, isi identitas dan deskripsi, lampirkan foto JPG/PNG/WebP maksimal 5 MB setelah kompresi, lalu setujui pernyataan keabsahan. Kompresi di browser, Turnstile, honeypot, dan batas lima aduan per jam per hash IP melindungi pengiriman.
- **Kode Tiket Instan**: Tiket acak format `SLP-YYMM-XXXXXXXX` diterbitkan langsung untuk warga.
- **Cek Status Aduan**: Lihat aduan dan respons publik, cari berdasarkan nomor aduan, nama TPS, atau lokasi. Nama dan telepon pelapor tidak ditampilkan.
- **Peta Armada**: Pembaruan setiap lima detik, plat disamarkan, tanpa nama sopir. Posisi yang lebih tua dari sepuluh menit tidak ditampilkan.
- **Jadwal Armada** menampilkan TPS, jenis armada, dan sesi pengangkutan berdasarkan tanggal WIB. Pilih tab hari, masukkan tanggal, atau pilih **Hari Ini**.

### 2. Sopir

- **Beranda dan Jadwal Saya**: Lihat progres TPS dan penugasan pribadi yang terhubung ke akun. Saat tidak ada tugas aktif, aplikasi menampilkan jadwal berikutnya bila tersedia.
- **Perjalanan**: Mulai dengan armada penugasan yang tersedia pada sesi hari ini. Form mewajibkan GPS siap dan memeriksanya ulang saat mulai; pelacak mengirim titik valid dengan batas interval lima detik serta memulihkan ringkasan jarak/kecepatan/elevasi setelah reload.
- **Unggah Bukti Lapangan**: Foto kamera/galeri untuk TPS dalam jadwal sopir dan armada hari ini, maksimal satu bukti per lokasi pada perjalanan yang sama. Foto JPG/PNG/WebP dikompres di browser, dibatasi 5 MB, dan disimpan melalui server.
- **Akhiri Perjalanan (Layar 10)**: Validasi ketat wajib memiliki minimal 1 foto bukti penanganan sebelum perjalanan dapat diakhiri dan status armada kembali ke `garasi`.

### 3. Kepala Bidang Pengelolaan Sampah

- **Jadwal Armada**: Tab Senin–Minggu dengan hari ini WIB sebagai pilihan awal, filter tanggal, dan daftar TPS, armada, pengemudi, serta sesi pengangkutan.
- **Pemantauan Operasional (Layar 11)**: Kartu statistik ringkasan (unit beroperasi, garasi, perawatan, ritasi hari ini, aduan baru), daftar perjalanan aktif, peta armada Realtime, serta riwayat GPS per perjalanan dengan filter tanggal WIB.
- **Galeri Bukti Pengangkutan (Layar 12)**: Grid dokumentasi visual dengan signed URL berumur pendek (≤ 5 menit), filter tanggal, armada, dan sopir, serta modal Lightbox layar penuh dengan swipe dan keyboard. Catatan validasi mengikuti foto yang dipilih.
- **Daftar & Detail Aduan (Layar 13/14)**: Manajemen aduan masuk, filter status dan tanggal, tampilan kartu di HP & tabel di desktop, serta form respon yang otomatis memperbarui status aduan via trigger database.
- **Fitur "Kabari WA" 1-Klik**: Tombol langsung di setiap baris antrean aduan, detail aduan, dan notifikasi pasca-respon untuk mengabari pelapor via WhatsApp Web/App dengan pesan otomatis resmi yang rapi memuat salam resmi DLH Kuningan, kode tiket, status tindak lanjut, catatan petugas, serta tautan pelacakan status warga.
- **Laporan Operasional**: Input waktu WIB, armada, personil, beberapa lokasi, biaya BBM, dan bukti pilihan. Penyimpanan laporan serta verifikasi bukti memakai satu transaksi.
- **Ekspor Excel**: Pilih sopir dan periode, maksimal 366 hari inklusif dan 10.000 baris data. Ekspor gabungan memuat lembar Operasional & BBM, Aduan, Perjalanan & Bukti, serta Jadwal Armada 2026 bila periode beririsan dengan 2026. Foto dapat tertanam dalam berkas; kegagalan membaca foto menghasilkan label pengganti. Lembar Jadwal 2026 memuat seluruh jadwal tahun itu dan tidak mengikuti pilihan sopir atau hari dalam periode.

### 4. Administrator (DLH Kuningan)

- **Kelola Armada (Layar 16–19)**: CRUD armada kendaraan sampah (Dump Truck, Armroll, Compactor, Pickup, dll.). Plat nomor otomatis kapital dan unik. Penghapusan armada yang memiliki riwayat operasional menerapkan **Soft Delete** (`is_active = false`) agar integritas riwayat tetap utuh.
- **Kelola Pengguna (Layar 20–23)**: CRUD akun petugas lapangan dan pimpinan via Supabase Auth Admin API. Proteksi sistem: Administrator tidak dapat menghapus atau menonaktifkan akun miliknya sendiri.
- **Kelola Sopir, TPS, dan Jadwal**: Hubungkan akun Sopir dengan armada, kontak opsional dan kru Dump Truck; susun penugasan beberapa TPS, hari, serta satu atau dua sesi. Perubahan data Sopir menyelaraskan jadwal terkait.
- **Retensi Identitas Warga**: Halaman statistik tetap tersedia, tetapi tindakan pembersihan manual dan otomatis ditunda. Batas simpan masih menunggu keputusan DLH.
- **Audit Log**: Aplikasi mencatat tindakan administratif pada `audit_log`; lihat rincian jalur tiap use case pada matriks keterlacakan.

---

## Tumpukan teknologi

Versi berikut mengikuti `frontend/package.json` pada pemeriksaan **16 Desember 2026**.

| Lapisan | Teknologi & Versi | Keterangan |
|---|---|---|
| **Framework** | Next.js `16.4.6`, React `19.3.0` | App Router, Server Components, Server Actions, Route Handlers, Turbopack |
| **Bahasa** | TypeScript `^5` (`@types/node` `^20`) | Definisi tipe database di `frontend/src/types/database.types.ts` |
| **Styling** | Tailwind CSS `4.3.3`, SVG | Token warna DLH, mobile-first (320–1920 px) |
| **Database & Auth** | Supabase / PostgreSQL | RLS, trigger, RPC, Realtime |
| **Klien Supabase** | `@supabase/supabase-js` `^2.119.0`, `@supabase/ssr` `^0.12.7` | Klien browser, sesi server, dan akses admin khusus server |
| **Peta Digital** | MapLibre GL `^6.22.0`, OpenFreeMap / OpenStreetMap | Peta publik, pemantauan aktif, riwayat GPS (`LineString`) |
| **Penyimpanan Foto** | Supabase Storage / IDrive e2 (`@aws-sdk/client-s3` `3.1183.0`) | Penyimpanan privat; signed URL maksimal 300 detik |
| **Ekspor Berkas** | ExcelJS `^4.4.0` | Multi-sheet spreadsheet generator dengan limit 10.000 baris |
| **Validasi & Proteksi** | Zod `^4.6.7`, `@marsidev/react-turnstile` `^1.6.3`, `@upstash/ratelimit` `^2.2.1` | Validasi server, anti-bot Turnstile, batas IP Redis Upstash |

---

## Struktur proyek

```text
SILAPOR-SAMPAH/
├── 0001_init_schema.sql         # Salinan skema awal; migrasi aktif berada di supabase/
├── PRD.md                      # Dokumen Kebutuhan Produk (23 Layar + States)
├── BUILD_GUIDE.md              # Panduan Arsitektur, Endpoint, & UAT
├── RESPONSIVE_SPEC.md          # Spesifikasi Responsif 320–1920 px & DoD
├── MASTER_PROMPT.md            # Workflow Fase 0–8 pengembangan sistem
├── README.md                   # Perilaku saat ini, instalasi, dokumen, dan verifikasi
├── skenariousecase.docx         # Skenario UC-01 sampai UC-17
├── activityusecase.*            # Activity dalam Word, PDF, dan draw.io
├── classdiagram*               # Class diagram dan tampilan rincian database
├── sequencediagram*             # Sequence dalam Word, PDF, draw.io, dan ZIP gambar
├── keterlacakan-sequence.md     # Pemetaan skenario, activity, class, dan kode
├── docs/superpowers/            # Catatan desain dan rencana implementasi
├── backend/                    # Berkas pendukung lama; server web dijalankan dari frontend/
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
    │   ├── test-mobile-ui.mjs      # Audit dengan sesi tersimpan, tanpa permintaan tulis
    │   └── test-responsive-audit.mjs
    └── src/
        ├── app/
        │   ├── page.tsx        # Beranda publik
        │   ├── aduan/, cek-status/, jadwal/, peta/ # Halaman publik
        │   ├── sopir/          # Portal Sopir: jadwal, perjalanan, bukti, akhiri
        │   ├── kabid/          # Modul Kabid (jadwal, pemantauan, galeri, aduan, laporan)
        │   ├── admin/          # Kelola Armada, TPS, Pengguna, Jadwal, Sopir, statistik retensi
        │   ├── login/          # Autentikasi staf & pesan kesalahan generik
        │   └── api/            # Penanganan permintaan aplikasi
        ├── components/
        │   ├── layout/         # HeaderDLH, Navbar, SopirNav, KabidNav, AdminNav
        │   ├── map/            # Leaflet client wrappers & Realtime tracking
        │   └── ui/             # Button, Input, Select, Textarea, Card, Badge, Dialog, TableCard
        ├── lib/
        │   ├── auth/           # Guard peran (requireRole), email mapping staf
        │   ├── format/         # Helper zona waktu WIB (Asia/Jakarta)
        │   ├── kabid/          # Helper kalender WIB dan pekan jadwal
        │   ├── sopir/          # Jadwal, bukti, penyaringan GPS & metrik rute
        │   ├── storage/        # IDrive e2 dan penyimpanan demo lokal
        │   ├── supabase/       # Integrasi autentikasi dan database
        │   └── validation/     # Skema validasi Zod & magic bytes gambar
        └── proxy.ts            # Sesi, guard route/peran, limiter login/API opsional
```

---

## Prasyarat dan instalasi

### 1. Prasyarat

- Node.js 22 atau lebih baru dan npm. Verifikasi README ini memakai Node.js 26.15.0; [Supabase telah menghentikan dukungan Node.js 20](https://supabase.com/changelog/45715-deprecation-notice-dropping-support-for-node-js-20).
- Database Supabase hosted atau stack lokal; konfigurasi lokal proyek memakai PostgreSQL 17.
- IDrive e2 untuk foto pada deployment, atau penyimpanan demo lokal saat development.

### 2. Langkah pemasangan

```bash
# Clone repositori
git clone https://github.com/MuhammadRizalNurfirdaus/SILAPOR-SAMPAH.git
cd SILAPOR-SAMPAH

# Pasang dependensi
npm ci
npm ci --prefix frontend

# Buat file konfigurasi lingkungan lokal
cp frontend/.env.local.example frontend/.env.local

# Isi konfigurasi sebelum menjalankan aplikasi
npm run dev
```

Buka alamat pengembangan yang ditampilkan terminal. Skrip root meneruskan `dev`, `build`, `start`, dan `lint` ke frontend; tes dijalankan dari frontend atau dengan `npm test --prefix frontend`.

### 3. Opsi Supabase lokal (butuh Docker)

```bash
# Dari root repo
npm run supabase:start
```

Pengelola menyiapkan konfigurasi database uji melalui berkas lokal. Setelah memastikan aplikasi memakai lingkungan uji, jalankan:

```bash
node frontend/scripts/seed-and-test-auth.mjs
npm run dev
```

Skrip seed membuat atau mengatur ulang akun pengujian. Jangan menjalankannya pada database operasional. Konfigurasi seed TPS berada di [supabase/seed.sql](supabase/seed.sql); pembuatan akun tetap memakai Supabase Auth. Proses instalasi stack dan penerapan migrasi dari kosong belum diuji ulang pada pembaruan README ini.

---

## Konfigurasi lokal

Pengelola menyiapkan konfigurasi koneksi dan integrasi secara privat pada `frontend/.env.local` atau pengaturan hosting. Berkas lokal tersebut tidak di-commit. README ini tidak memuat nilai maupun contoh konfigurasi koneksi.

Development menyediakan penyimpanan demo lokal; deployment memakai penyimpanan privat yang disiapkan pengelola. Berkas foto demo dan sesi pengujian juga harus dijaga di luar commit.

---

## Perintah dan pengujian

Jalankan perintah dari folder `frontend`:

```bash
# Menjalankan server development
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

### Regresi browser GPS dan galeri

Jalankan server development dan siapkan berkas sesi pengujian Kabid/Admin yang masih berlaku. Uji galeri memerlukan minimal dua foto yang sudah ada. Simpan berkas sesi di luar repositori karena berisi informasi autentikasi; pengelola menyiapkan browser serta sesi secara lokal.

```bash
# Dari folder frontend; ganti path dengan berkas sesi uji Anda
node scripts/test-galeri-validasi.mjs /path/ke/storage-state-kabid.json
node scripts/test-gps-map.mjs /path/ke/storage-state-kabid.json
```

Uji Galeri memeriksa tombol, keyboard, swipe, dan buka ulang pratinjau tanpa mengirim validasi ke database. Uji peta memakai respons GPS simulasi untuk memeriksa penyaringan metadata dan perpindahan riwayat ke Live.

### Audit tampilan dengan sesi yang sudah ada

Jalankan dari `frontend/` dengan server development aktif:

```bash
node scripts/test-mobile-ui.mjs
```

Skrip menguji halaman publik pada sepuluh ukuran layar, termasuk 320×640 dan landscape 844×390. Pengelola menyiapkan browser dan sesi tiap peran secara lokal; peran tanpa sesi dilewati. Skrip memblokir permintaan tulis dan logout.

### Skenario UAT pada database uji

Skrip berikut memakai konfigurasi lokal. Beberapa membuat akun, mereset password, menulis data, atau menjalankan alur lama. Gunakan database uji terpisah dan sesuaikan asumsi akun/skema sebelum menjalankannya. Tes unit di atas tidak memerlukan seed akun operasional.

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

# UAT Fitur "Kabari WA" 1-Klik Modul Kabid
node scripts/test-kabari-wa.mjs

# Audit Responsif Matriks 10 Resolusi (320–1920 px Tanpa Overflow)
node scripts/test-responsive-audit.mjs
```

`test-uupdp-retensi.mjs` masih menguji anonimisasi lama dan tidak sesuai kebijakan penundaan saat ini. Jangan memakainya sebagai bukti kelulusan retensi. Untuk audit tanpa login baru, gunakan `test-mobile-ui.mjs`; skrip audit responsif lama memakai kredensial uji bawaan.

---

## Akun dan panduan pengguna

### Akun dan login

Masukkan username dan kata sandi yang diberikan pengelola pada halaman login. Identitas akun, email internal, dan penugasan pengemudi tidak dicantumkan dalam dokumentasi publik.

| Peran | Akses |
|---|---|
| Administrator | Kelola Data dan seluruh modul Kabid |
| Kepala Bidang | Jadwal Armada, Pemantauan, Galeri, Aduan, Laporan |
| Sopir | Beranda, Jadwal Saya, Perjalanan, GPS, Unggah Bukti |


### 1. Warga / Pelapor (Publik)

1. Buka halaman utama atau klik menu **Buat Aduan**.
2. Pilih TPS yang tersedia, unggah foto tumpukan sampah, ketik lokasi patokan, serta isi nama dan nomor telepon.
3. Setujui pernyataan keabsahan, selesaikan Turnstile, lalu kirim aduan.
4. Simpan **Kode Tiket** yang tampil di layar (misal: `SLP-2611-XXXXXXXX`).
5. Cari nomor aduan, TPS, atau lokasi pada **Cek Status** untuk melihat tindak lanjut petugas. Jadwal dan peta publik tersedia tanpa login.

### 2. Sopir Armada

1. Buka halaman login, masukkan username pengemudi dan password dari Admin.
2. Buka **Jadwal Saya** untuk melihat penugasan. Pada sesi aktif, buka **Perjalanan** dan pilih armada penugasan yang tersedia.
3. Aktifkan GPS, izin lokasi, serta waktu otomatis. Tekan **Mulai Perjalanan**; aplikasi memeriksa GPS ulang. Biarkan portal Sopir terbuka selama bertugas untuk pelacakan dan ringkasan jarak/kecepatan/elevasi.
4. Setelah mengangkut sampah, pilih TPS terjadwal yang belum dibuktikan pada perjalanan tersebut dan unggah foto melalui **Unggah Foto Bukti**.
5. Setelah rute pengangkutan selesai, klik **Akhiri Perjalanan** (wajib minimal ada 1 foto bukti). Unit armada akan otomatis kembali berstatus *Di Garasi*.

### 3. Kepala Bidang (Kabid)

1. Buka halaman login dengan akun Kepala Bidang yang diberikan pengelola.
2. Buka **Jadwal Armada** untuk melihat jadwal hari ini WIB. Pilih tab Senin–Minggu atau tanggal lain untuk memeriksa TPS, armada, pengemudi, dan sesi.
3. Di menu **Pemantauan**, pantau posisi armada dan ritasi harian. Pilih tanggal pada peta untuk melihat riwayat per perjalanan, lalu klik **Live** untuk kembali ke pemantauan aktif.
4. Di menu **Galeri Bukti**, periksa dan validasi foto. Saat berpindah foto, kolom catatan memuat catatan tersimpan foto tujuan atau kosong. Jika foto keluar dari filter setelah validasi, pratinjau menutup.
5. Di menu **Daftar Aduan**, pilih aduan warga yang masuk untuk melihat titik lokasi dan memberikan **Respon Petugas** (ubah status menjadi *Diproses*, *Selesai*, atau *Ditolak*).
6. Di **Laporan Operasional**, isi armada, personil, lokasi, biaya BBM, dan bukti pilihan. Penyimpanan memerlukan RPC batch pada database tujuan. Pilih sopir dan periode pada bagian **Ekspor Excel** untuk mengunduh rekap.

### 4. Administrator

1. Buka halaman login dengan akun Administrator yang diberikan pengelola.
2. Buka **Kelola Data** untuk tab Armada, TPS, Pengguna, Jadwal, dan Sopir. Tambah atau ubah data melalui dialog.
3. Buat akun berperan Sopir, lalu hubungkan pada master Sopir dengan armada yang ditugaskan. Isi kru untuk Dump Truck bila diperlukan.
4. Susun jadwal dari master Sopir, pilih TPS, hari pengangkutan dan sesi. Periksa jadwal melalui akun Sopir/Kabid.
5. Gunakan halaman retensi untuk melihat statistik. Pembersihan aplikasi ditunda sampai ada kebijakan simpan yang disetujui DLH.

---

## Keamanan dan privasi

Pengguna internal mengakses fitur sesuai peran. Server memvalidasi input dan unggahan; foto memakai penyimpanan privat dengan tautan sementara. Tampilan aduan publik tidak memuat nama atau telepon pelapor, dan peta publik menyamarkan plat serta menghilangkan nama sopir.

Pengelola menyimpan informasi koneksi, kredensial layanan, identitas akun, dan hasil pemeriksaan keamanan internal secara privat. Contoh password pada bagian pengujian hanya untuk lingkungan uji. Rilis produksi masih memerlukan peninjauan keamanan dan UAT; kelulusan tes/build belum menyatakan aplikasi siap produksi.

---

## Deployment ke Vercel

### 1. Persiapan Repositori & Pengaturan Project
1. Pastikan seluruh perubahan terbaru sudah di-*commit* dan di-*push* ke GitHub/GitLab/Bitbucket.
2. Buka [Vercel Dashboard](https://vercel.com/) → **Add New Project** → pilih repositori `SILAPOR-SAMPAH`.
3. Atur **Project Settings** berikut:
   - **Framework Preset:** `Next.js`
   - **Root Directory:** `frontend` *(wajib, karena aplikasi Next.js berada di subfolder `frontend/`)*
   - **Build Command:** `npm run build` *(bawaan)*
   - **Install Command:** `npm install` *(bawaan)*
   - **Node.js Version:** `20.x` atau `22.x`

### 2. Environment Variables di Vercel
Tambahkan variabel berikut pada menu **Settings → Environment Variables** di Vercel (centang *Production*, *Preview*, dan *Development* sesuai kebutuhan):

| Variabel | Wajib | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | URL proyek Supabase (`https://<project-ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Ya | Anon/Publishable key Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya | Service Role key Supabase *(hanya untuk server, jangan beri awalan `NEXT_PUBLIC_`)* |
| `NEXT_PUBLIC_SITE_URL` | Ya | URL produksi Vercel Anda (mis. `https://silapor-sampah.vercel.app`) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Ya | Site Key Cloudflare Turnstile untuk form aduan publik |
| `TURNSTILE_SECRET_KEY` | Ya | Secret Key Cloudflare Turnstile *(server-only)* |
| `IP_HASH_SALT` | Ya | String acak rahasia untuk *hashing* IP pelapor aduan |
| `CRON_SECRET` | Opsional | Token otorisasi endpoint `/api/cron/retensi` |
| `UPSTASH_REDIS_REST_URL` | Opsional | URL REST Upstash Redis untuk *rate limiting* aduan/login |
| `UPSTASH_REDIS_REST_TOKEN` | Opsional | Token REST Upstash Redis |

> [!IMPORTANT]
> Jika Anda menggunakan **custom domain** (selain `*.vercel.app` atau `localhost`), pastikan domain tersebut juga kompatibel dengan konfigurasi `experimental.serverActions.allowedOrigins` di `frontend/next.config.ts` (atau tambahkan domain kustom Anda sebelum deploy) agar *Server Actions* berjalan lancar.

### 3. Konfigurasi Supabase Setelah Deploy
1. Di **Supabase Dashboard → Authentication → URL Configuration**, tambahkan URL Vercel Anda (mis. `https://silapor-sampah.vercel.app/**`) ke **Redirect URLs** dan perbarui **Site URL**.
2. Jika menggunakan **Cloudflare Turnstile**, daftarkan domain Vercel (`*.vercel.app` / domain kustom) pada daftar *Hostname* di dashboard Cloudflare Turnstile.

### 4. Deploy & Verifikasi Pasca-Deploy
1. Klik **Deploy** di Vercel dan tunggu hingga status menjadi **Ready**.
2. Uji rute utama secara langsung di URL produksi:
   - Publik: `/`, `/peta`, `/jadwal`, `/aduan/baru`, `/cek-status`
   - Internal: `/login` (uji login & pop-up `Login Berhasil`), `/admin/armada`, `/sopir` (uji GPS & unggah foto), `/kabid` (uji peta & ekspor `.xlsx`).

---

## Batasan dan keputusan DLH

- **GPS dan koneksi lapangan**: Browser memerlukan halaman terbuka, izin lokasi, serta waktu perangkat benar. Aplikasi mencoba ulang pengiriman yang gagal, tetapi belum memiliki antrean offline persisten atau jaminan GPS di latar. Perlu uji HP fisik dan rute dengan sinyal lemah.
- **Jadwal ekspor**: Lembar referensi masih khusus tahun 2026 dan memuat seluruh jadwal tahun itu. Jadwal harian pada portal tetap memakai tahun dari tanggal pilihan; kebutuhan ekspor lintas tahun perlu diputuskan terpisah.
- **Retensi**: DLH perlu menetapkan masa simpan identitas/foto, dasar pemrosesan, dan penanggung jawab sebelum anonimisasi diaktifkan. Dua tahun pada rancangan lama belum menjadi kebijakan operasional yang disahkan.
- **Pengelola akun dan rilis**: Tentukan pemegang Admin, prosedur reset password, target waktu respons aduan, dan pihak yang menyetujui UAT sebelum penggunaan operasional.
