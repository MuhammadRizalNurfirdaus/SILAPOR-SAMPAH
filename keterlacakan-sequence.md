# Keterlacakan Sequence Diagram SILAPOR SAMPAH

Tujuh belas diagram mengikuti ID, nama, peran pengguna, dan alur utama pada skenario serta activity terbaru. Tambah, Ubah dan Hapus memiliki urutan pesan masing-masing dalam satu diagram use case. Rincian penolakan, kegagalan dan pemulihan tetap dijelaskan pada skenario dan activity.
Seluruh partisipan memakai kotak Object, garis kehidupan dan activation bar. Interaksi memakai Object message dengan panah terbuka, Message to self dan Return message putus-putus. Tidak ada kotak fragment atau stereotype.
Lifeline `: nama_tabel` merujuk instans entitas pada classdiagram terbaru. Peran pengguna, antarmuka dan layanan juga ditampilkan sebagai objek sesuai notasi yang digunakan.
Destruction marker (X) digunakan hanya ketika objek benar-benar diakhiri. Logout mengakhiri sesi, sementara objek layanan autentikasi tetap hidup; akhir garis kehidupan biasa tidak diberi X.
Operasi entitas merupakan tanggung jawab logis. Akses penyimpanan, autentikasi, dan data publik tetap melalui layanan aplikasi.
Kondisi teks memisahkan pilihan tindakan/peran yang mandiri: satu permintaan hanya menjalankan jalur yang dipilih, bukan Tambah lalu Ubah lalu Hapus. Kondisi di awal pesan menyatakan tindakan yang opsional atau pilihan berdasarkan riwayat.
Pada Hapus TPS, pencatatan audit berlaku setelah penghapusan fisik; jalur penonaktifan akibat riwayat mengembalikan hasil tanpa langkah audit tersebut.
Pada ekspor, data jadwal pengangkutan diambil seluruhnya tanpa filter Sopir/tanggal; filter periode/Sopir berlaku pada bagian laporan yang mendukungnya.
Diagram tidak memiliki judul atas. Caption Word dan nama halaman draw.io mengidentifikasi setiap use case.
Word/PDF memakai A3 portrait/landscape dengan teks pesan minimal 10 pt. Diagram panjang bersambung pada celah antarpesan tanpa mengulang kotak objek. SVG/PNG dan halaman Draw.io tetap 17 gambar utuh.

| UC / halaman activity | Nama use case | Aktor | Class terkait | Berkas gambar |
|---|---|---|---|---|
| UC-01 | Login Sistem | Admin, Sopir, Kepala Bidang Pengelolaan Sampah. | profiles | uc-01-login-sistem |
| UC-02 | Kelola Data Armada | Admin. | armada, audit_log, perjalanan | uc-02-kelola-data-armada |
| UC-03 | Kelola Data Pengguna | Admin. | profiles, audit_log | uc-03-kelola-data-pengguna |
| UC-04 | Kelola Data Sopir | Admin. | sopir, audit_log, jadwal_pengangkutan | uc-04-kelola-data-sopir |
| UC-05 | Kelola Data TPS | Admin. | tps, audit_log, aduan | uc-05-kelola-data-tps |
| UC-06 | Kelola Data Jadwal | Admin. | jadwal_pengangkutan, sopir, audit_log | uc-06-kelola-data-jadwal |
| UC-07 | Melihat Jadwal Armada | Sopir, Kepala Bidang Pengelolaan Sampah. | sopir, jadwal_pengangkutan | uc-07-melihat-jadwal-armada |
| UC-08 | Memulai Perjalanan Armada (Rute Garasi) | Sopir. | perjalanan, lokasi_armada | uc-08-memulai-perjalanan-armada-rute-garasi |
| UC-09 | Mengunggah Foto TPS yang Sudah Diangkut | Sopir. | perjalanan, bukti_pengangkutan | uc-09-mengunggah-foto-tps-yang-sudah-diangkut |
| UC-10 | Mengakhiri Perjalanan Armada (Kembali ke Garasi) | Sopir. | perjalanan, bukti_pengangkutan, armada | uc-10-mengakhiri-perjalanan-armada-kembali-ke-garasi |
| UC-11 | Menyampaikan Aduan Lokasi Sampah | Masyarakat. | tps, aduan | uc-11-menyampaikan-aduan-lokasi-sampah |
| UC-12 | Melihat Hasil Respon Aduan | Masyarakat. | aduan, respon_aduan | uc-12-melihat-hasil-respon-aduan |
| UC-13 | Memantau Posisi Armada dan Status Pengangkutan | Kepala Bidang Pengelolaan Sampah, Masyarakat. | lokasi_armada, armada, perjalanan | uc-13-memantau-posisi-armada-dan-status-pengangkutan |
| UC-14 | Memeriksa Foto Bukti Pengangkutan | Kepala Bidang Pengelolaan Sampah. | bukti_pengangkutan | uc-14-memeriksa-foto-bukti-pengangkutan |
| UC-15 | Menerima dan Merespon Aduan Masyarakat | Kepala Bidang Pengelolaan Sampah. | aduan, bukti_pengangkutan, respon_aduan | uc-15-menerima-dan-merespon-aduan-masyarakat |
| UC-16 | Membuat Laporan dan Ekspor Excel (.xlsx) | Kepala Bidang Pengelolaan Sampah, Admin. | laporan_operasional, bukti_pengangkutan, perjalanan, jadwal_pengangkutan | uc-16-membuat-laporan-dan-ekspor-excel-xlsx |
| UC-17 | Logout Sistem | Admin, Sopir, Kepala Bidang Pengelolaan Sampah. |  | uc-17-logout-sistem |

## Pemetaan sumber

### UC-01: Login Sistem

Prasyarat: Pengguna memiliki akun aktif dari Admin dan berada pada halaman login.

Sumber: `frontend/src/app/login/actions.ts`, `frontend/src/lib/auth/username.ts`.

### UC-02: Kelola Data Armada

Prasyarat: Admin telah login dan membuka menu Kelola Data pada tab Armada.

Sumber: `frontend/src/app/admin/actions.ts`, `frontend/src/app/admin/loadAdminData.ts`.

### UC-03: Kelola Data Pengguna

Prasyarat: Admin telah login dan membuka menu Kelola Data pada tab Pengguna.

Sumber: `frontend/src/app/admin/actions.ts`.

### UC-04: Kelola Data Sopir

Prasyarat: Admin telah login dan membuka tab Sopir. Akun berperan Sopir serta data armada telah tersedia untuk penambahan data.

Sumber: `frontend/src/app/admin/actions.ts`.

### UC-05: Kelola Data TPS

Prasyarat: Admin telah login dan membuka menu Kelola Data pada tab TPS.

Sumber: `frontend/src/app/admin/actions.ts`, `frontend/src/app/admin/loadAdminData.ts`.

### UC-06: Kelola Data Jadwal

Prasyarat: Admin telah login dan membuka tab Jadwal. Sopir aktif telah terhubung ke akun Sopir aktif dan memiliki armada; data TPS tersedia.

Sumber: `frontend/src/app/admin/actions.ts`, `frontend/src/lib/jadwal.ts`.

### UC-07: Melihat Jadwal Armada

Prasyarat: Sopir atau Kepala Bidang Pengelolaan Sampah telah login dan membuka menu jadwal sesuai perannya.

Sumber: `frontend/src/lib/sopir/jadwal.ts`, `frontend/src/lib/kabid/jadwal.ts`, `frontend/src/app/kabid/jadwal/page.tsx`.

### UC-08: Memulai Perjalanan Armada (Rute Garasi)

Prasyarat: Sopir telah login, belum memiliki perjalanan aktif, dan memiliki tugas pada sesi hari ini yang belum selesai. Armada tersedia dengan status garasi; GPS dan izin lokasi aktif.

Sumber: `frontend/src/app/sopir/actions.ts`, `frontend/src/app/sopir/FormMulaiPerjalanan.tsx`, `frontend/src/app/sopir/perjalanan/PelacakGPS.tsx`.

### UC-09: Mengunggah Foto TPS yang Sudah Diangkut

Prasyarat: Sopir telah login, memiliki perjalanan aktif miliknya, dan telah mengangkut sampah pada TPS terjadwal yang belum memiliki bukti di perjalanan tersebut.

Sumber: `frontend/src/app/sopir/actions.ts`, `supabase/migrations/20261210063140_jadwal_sopir_pribadi.sql`.

### UC-10: Mengakhiri Perjalanan Armada (Kembali ke Garasi)

Prasyarat: Sopir telah login, memiliki perjalanan aktif miliknya, dan kembali ke garasi. Minimal satu foto bukti telah terunggah agar perjalanan dapat diselesaikan.

Sumber: `frontend/src/app/sopir/actions.ts`, `supabase/migrations/20261116061302_init_schema.sql`.

### UC-11: Menyampaikan Aduan Lokasi Sampah

Prasyarat: Masyarakat membuka Buat Aduan dan memiliki foto lokasi. TPS tujuan aktif dan belum memiliki aduan berstatus Baru atau Diproses.

Sumber: `frontend/src/app/api/aduan/route.ts`, `frontend/src/app/aduan/baru/FormAduan.tsx`.

### UC-12: Melihat Hasil Respon Aduan

Prasyarat: Masyarakat membuka menu Melihat Aduan tanpa login. Nomor laporan, nama TPS, atau lokasi dapat digunakan untuk mempersempit pencarian.

Sumber: `frontend/src/app/cek-status/page.tsx`, `frontend/src/app/cek-status/CekStatusForm.tsx`.

### UC-13: Memantau Posisi Armada dan Status Pengangkutan

Prasyarat: Kepala Bidang Pengelolaan Sampah telah login untuk membuka Pemantauan. Masyarakat membuka Peta Armada tanpa login. Posisi bergantung pada data GPS yang terkirim.

Sumber: `frontend/src/app/api/public/armada/route.ts`, `frontend/src/app/api/kabid/armada-posisi/route.ts`.

### UC-14: Memeriksa Foto Bukti Pengangkutan

Prasyarat: Kepala Bidang Pengelolaan Sampah telah login dan membuka Galeri. Sopir telah mengunggah bukti foto untuk diperiksa.

Sumber: `frontend/src/app/kabid/galeri/page.tsx`, `frontend/src/app/kabid/galeri/GaleriClient.tsx`, `frontend/src/app/kabid/actions.ts`.

### UC-15: Menerima dan Merespon Aduan Masyarakat

Prasyarat: Kepala Bidang Pengelolaan Sampah telah login dan membuka Aduan Masyarakat. Masyarakat telah mengirim aduan untuk ditindaklanjuti.

Sumber: `frontend/src/app/kabid/actions.ts`, `supabase/migrations/20261116061302_init_schema.sql`.

### UC-16: Membuat Laporan dan Ekspor Excel (.xlsx)

Prasyarat: Aktor telah login dengan hak akses Kepala Bidang/Admin dan membuka Laporan. Data yang akan diekspor tersedia pada periode pilihan.

Sumber: `frontend/src/app/kabid/actions.ts`, `frontend/src/app/api/laporan/route.ts`.

### UC-17: Logout Sistem

Prasyarat: Pengguna telah login dan berada pada halaman internal aplikasi.

Sumber: `frontend/src/app/api/auth/logout/route.ts`, `frontend/src/lib/auth/guard.ts`.

## Acuan

`skenariousecase.docx`, `activityusecase.drawio`, `classdiagram.drawio`, dan fungsi aplikasi terkait.
Model Rational Rose `perancangan.mdl` memuat struktur use case lama; penamaan yang digunakan adalah 17 skenario dan activity terbaru.
Pemeriksaan merupakan pencocokan dokumen, model, sumber aplikasi, dan render; tidak menjalankan transaksi operasional atau mengubah database.
