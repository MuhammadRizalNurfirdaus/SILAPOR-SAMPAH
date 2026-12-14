# Keterlacakan Sequence Diagram SILAPOR SAMPAH

Tujuh belas diagram menghubungkan langkah skenario dan aktivitas dengan pesan sequence serta operasi class. Pada UC-01, pengguna yang gagal login kembali mengisi username dan password. Hanya pengguna yang berhasil masuk yang mencapai akhir aktivitas. Pada UC-02 sampai UC-06, diagram aktivitas mencontohkan satu rangkaian kerja Admin. Setelah membaca daftar, Admin menambah data, mengubahnya, lalu menghapusnya. Sistem memperbarui daftar setiap kali tindakan berhasil. Jika Tambah atau Ubah gagal, Admin kembali ke isian pada tahap tersebut. Jika Hapus gagal, Admin kembali memilih data dan mengonfirmasi penghapusan.
Setiap diagram aktivitas memiliki satu panah menuju End dari langkah yang berhasil. Jika terjadi kesalahan, alur kembali ke langkah yang perlu diperbaiki. Ketiga aktor UC-07 berbagi langkah terakhir untuk membaca jadwal sesuai peran. Kedua aktor UC-13 juga berbagi langkah terakhir. Pada UC-16, jika ekspor gagal, Kepala Bidang kembali memilih bulan dan tahun. Data operasional yang sudah tersimpan tetap tersedia.
Setiap diagram memiliki tiga partisipan: aktor, Sistem, dan Database. Nama peran ditempatkan di bawah simbol aktor; Sistem dan Database memakai kotak Object kuning muda. Seluruh nama partisipan tanpa awalan titik dua. Lifeline vertikal putus-putus; interaksi memakai panah terbuka, self message dan return message putus-putus. Tidak ada judul atas, kotak fragment atau stereotype.
Sistem mencakup antarmuka web, logika aplikasi, autentikasi, GPS perangkat, verifikasi keamanan, penyimpanan foto dan ekspor. Database merangkum penyimpanan data aplikasi; nama tabel terkait dicatat pada matriks di bawah. Layanan serta tabel tidak digambar sebagai partisipan terpisah.
Destruction marker (X) digunakan hanya ketika objek benar-benar diakhiri. Logout mengakhiri sesi, sementara objek layanan autentikasi tetap hidup; akhir garis kehidupan biasa tidak diberi X.
Pesan menggambarkan interaksi logis. Pembacaan/penyimpanan data terjadi antara Sistem dan Database; autentikasi, penyimpanan foto, pengambilan GPS, validasi dan ekspor yang rinci dirangkum sebagai aktivitas Sistem. Masyarakat mengakses data melalui Sistem. Database pada Logout tidak menerima pesan karena tidak ada akses tabel aplikasi yang diperlukan.
Pada diagram sequence, label [Tambah], [Ubah], dan [Hapus] menandai kelompok pesan untuk setiap tindakan. Dalam aplikasi, Admin dapat menjalankan tiap tindakan secara terpisah. Label peran seperti [Sopir] atau [Kepala Bidang] menunjukkan siapa yang menjalankan langkah tersebut. Pesan kegagalan dan pemulihan hanya berlaku ketika kondisi terkait terjadi.
Pada Hapus TPS, pencatatan audit berlaku setelah penghapusan fisik; jalur penonaktifan akibat riwayat mengembalikan hasil tanpa langkah audit tersebut.
Pada input laporan, laporan operasional dan validasi bukti terpilih disimpan bersama; kegagalan membatalkan seluruh perubahan. Pada ekspor, pesan merangkum pengambilan data dan penyusunan lembar operasional/BBM, perjalanan/bukti serta jadwal sesuai skenario.
Diagram tidak memiliki judul atas. Caption Word dan nama halaman draw.io mengidentifikasi setiap use case.
Word/PDF memakai A3 portrait dengan teks pesan minimal 10 pt. Diagram panjang bersambung pada celah antarpesan tanpa mengulang kotak objek. SVG/PNG dan halaman Draw.io tetap 17 gambar utuh.

| UC / halaman activity | Nama use case | Aktor | Class terkait | Berkas gambar |
|---|---|---|---|---|
| UC-01 | Login Sistem | Admin, Sopir, Kepala Bidang Pengelolaan Sampah. | profiles | uc-01-login-sistem |
| UC-02 | Kelola Data Armada | Admin. | armada, audit_log, perjalanan | uc-02-kelola-data-armada |
| UC-03 | Kelola Data Pengguna | Admin. | profiles, audit_log | uc-03-kelola-data-pengguna |
| UC-04 | Kelola Data Sopir | Admin. | sopir, audit_log, jadwal_pengangkutan | uc-04-kelola-data-sopir |
| UC-05 | Kelola Data TPS | Admin. | tps, audit_log, aduan | uc-05-kelola-data-tps |
| UC-06 | Kelola Data Jadwal | Admin. | jadwal_pengangkutan, sopir, audit_log | uc-06-kelola-data-jadwal |
| UC-07 | Melihat Jadwal Armada | Sopir, Kepala Bidang Pengelolaan Sampah, dan Masyarakat. | sopir, jadwal_pengangkutan | uc-07-melihat-jadwal-armada |
| UC-08 | Memulai Perjalanan Armada (Rute Garasi) | Sopir. | perjalanan, lokasi_armada | uc-08-memulai-perjalanan-armada-rute-garasi |
| UC-09 | Mengunggah Foto TPS yang Sudah Diangkut | Sopir. | perjalanan, bukti_pengangkutan | uc-09-mengunggah-foto-tps-yang-sudah-diangkut |
| UC-10 | Mengakhiri Perjalanan Armada (Kembali ke Garasi) | Sopir. | perjalanan, bukti_pengangkutan, armada | uc-10-mengakhiri-perjalanan-armada-kembali-ke-garasi |
| UC-11 | Menyampaikan Aduan Lokasi Sampah | Masyarakat. | tps, aduan | uc-11-menyampaikan-aduan-lokasi-sampah |
| UC-12 | Melihat Hasil Respon Aduan | Masyarakat. | aduan, respon_aduan | uc-12-melihat-hasil-respon-aduan |
| UC-13 | Memantau Posisi Armada dan Status Pengangkutan | Kepala Bidang Pengelolaan Sampah, Masyarakat. | lokasi_armada, armada, perjalanan | uc-13-memantau-posisi-armada-dan-status-pengangkutan |
| UC-14 | Memeriksa Foto Bukti Pengangkutan | Kepala Bidang Pengelolaan Sampah. | bukti_pengangkutan | uc-14-memeriksa-foto-bukti-pengangkutan |
| UC-15 | Menerima dan Merespon Aduan Masyarakat | Kepala Bidang Pengelolaan Sampah. | aduan, bukti_pengangkutan, respon_aduan | uc-15-menerima-dan-merespon-aduan-masyarakat |
| UC-16 | Membuat Laporan Bulanan dan Ekspor Excel (.xlsx) | Kepala Bidang Pengelolaan Sampah. | laporan_operasional, bukti_pengangkutan, perjalanan, jadwal_pengangkutan | uc-16-membuat-laporan-dan-ekspor-excel-xlsx |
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

Sopir dan Kepala Bidang telah login. Masyarakat mengakses halaman publik tanpa login.

| Aktor | Jadwal yang ditampilkan | Sumber di `frontend/src/` |
|---|---|---|
| Sopir | Jadwal Saya memuat penugasan pribadi dan menandai tugas hari ini (WIB). | `app/sopir/JadwalSopir.tsx`, `lib/sopir/jadwal.ts` |
| Kepala Bidang Pengelolaan Sampah | Jadwal Armada memuat TPS, jenis armada, sesi, pelat nomor, dan nama pengemudi. | `app/kabid/jadwal/page.tsx`, `lib/kabid/jadwal.ts` |
| Masyarakat | Jadwal Armada di `/jadwal` hanya memuat TPS, jenis armada, dan sesi untuk tanggal pilihan. | `app/jadwal/page.tsx`, `app/jadwal/JadwalPublik.tsx`, `app/api/public/jadwal/route.ts` |

Pengujian BB-27–BB-29 mencakup Sopir dan Kepala Bidang. Gambar 7 pada laporan pengujian 17 use case dan Gambar A.8 pada laporan Uji Web memperlihatkan jadwal publik. Pengujian `frontend/src/app/api/public/jadwal/route.test.mts` memeriksa data yang dapat dilihat tanpa login.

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

### UC-16. Membuat Laporan Bulanan dan Ekspor Excel (.xlsx)

Kepala Bidang Pengelolaan Sampah telah login dan memiliki akses ke menu Laporan. Hanya Kepala Bidang yang dapat membuat dan mengekspor laporan. Setiap laporan mencakup satu bulan kalender, dari tanggal pertama hingga tanggal terakhir bulan dan tahun pilihan menurut WIB.

Gambar 31 pada [wireframe](docs/wireframe/Wireframe-SILAPOR-SAMPAH.docx) menunjukkan pilihan bulan, tahun, dan cakupan sopir. Kode terkait berada di `frontend/src/app/kabid/actions.ts` dan `frontend/src/app/api/laporan/route.ts`. Perbedaan antara rancangan dan aplikasi saat ini dijelaskan di [daftar use case](README.md#daftar-use-case).

### UC-17: Logout Sistem

Prasyarat: Pengguna telah login dan berada pada halaman internal aplikasi.

Sumber: `frontend/src/app/api/auth/logout/route.ts`, `frontend/src/lib/auth/guard.ts`.

## Keterlacakan langkah

Nomor pesan merujuk sequence diagram pada use case yang sama. ID node activity merujuk halaman dengan ID UC yang sama dalam `activityusecase.drawio`. Beberapa langkah digabung dalam satu pesan; langkah yang memerlukan akses data diuraikan menjadi beberapa pesan. Operasi class merupakan tanggung jawab logis yang dijalankan melalui Sistem, bukan nama query SQL.


### UC-01 — kesesuaian skenario, activity dan class

Operasi class terkait: `profiles.login()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Pengguna membuka halaman Login Sistem. | 1 |
| 2. Sistem menampilkan formulir username dan password. | 2 |
| 3. Pengguna mengisi username dan password, lalu menekan tombol Login. | 3 |
| 4. Sistem memeriksa kecocokan akun dan status aktif pengguna. | 4–6 |
| 5. Sistem membuat sesi dan mengarahkan pengguna ke halaman awal sesuai peran: Kelola Data untuk Admin, Pemantauan untuk Kepala Bidang, atau Dashboard Sopir. | 7–9 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka halaman login | 1 |
| n2 | Menampilkan formulir login | 2 |
| n3 | Mengisi username dan password | 3 |
| n4 | Menekan Login | 3 |
| n5 | Memeriksa kecocokan akun | 4 |
| n6 | Memeriksa status aktif akun | 5 |
| n8 | Membuat sesi pengguna | 7 |
| n9 | Membuka halaman sesuai peran | 8 |
| n10 | Mengakses fitur sesuai hak akses | 9 |
| n11 | Menampilkan kesalahan login | 11 |

Pesan 10–12 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-02 — kesesuaian skenario, activity dan class

Operasi class terkait: `armada.simpan()`, `armada.hapusAtauNonaktifkan()`, `audit_log.catatTindakan()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Admin membuka tab Armada dan mencari kendaraan yang diperlukan. | 1 |
| 2. Sistem menampilkan daftar armada beserta plat nomor, jenis, dan statusnya. | 3–5 |
| 3. Admin memilih Tambah atau Ubah, mengisi data armada, lalu menekan Simpan. | 6–9; 15–20 |
| 4. Sistem memvalidasi data dan keunikan plat nomor, lalu menyimpan perubahan. | 10–14; 21–28 |
| 5. Sebagai pilihan lain, Admin memilih Hapus dan mengonfirmasi tindakan. | 29–31 |
| 6. Sistem memeriksa perjalanan aktif dan riwayat. Armada tanpa riwayat dapat dihapus; armada dengan riwayat dinonaktifkan. | 32–37 |
| 7. Sistem memperbarui daftar armada dan mencatat tindakan administratif. | 12–14; 26–28; 38–40 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka tab Armada | 1 |
| n2 | Menampilkan daftar armada | 5 |
| n3 | Membaca daftar armada | 5 |
| n7 | Memilih Tambah Armada | 6 |
| n8 | Menampilkan formulir armada | 7 |
| n9 | Mengisi plat nomor, jenis, dan status | 8 |
| n10 | Mengisi kapasitas atau wilayah opsional | 8 |
| n11 | Menekan Simpan | 8 |
| n12 | Memeriksa kelengkapan data | 9 |
| n13 | Memeriksa keunikan plat nomor | 9 |
| n15 | Menyimpan armada baru | 10 |
| n17 | Mencatat penambahan armada | 12 |
| n18 | Memperbarui daftar armada | 14 |
| n19 | Menampilkan kesalahan data armada | 41 |
| n20 | Menampilkan kegagalan menyimpan armada | 42 |
| n24 | Memilih armada tujuan | 15 |
| n25 | Memilih Ubah Armada | 15 |
| n26 | Menampilkan formulir armada | 18 |
| n27 | Mengubah plat nomor, jenis, dan status | 19 |
| n28 | Mengubah kapasitas atau wilayah opsional | 19 |
| n29 | Menekan Simpan | 19 |
| n30 | Memeriksa kelengkapan data | 20 |
| n31 | Memeriksa keunikan plat nomor | 20 |
| n32 | Memeriksa perlindungan perjalanan aktif | 21 |
| n34 | Menyimpan perubahan armada | 24 |
| n36 | Mencatat perubahan armada | 26 |
| n37 | Memperbarui daftar armada | 28 |
| n38 | Menampilkan kesalahan data armada | 41 |
| n39 | Menampilkan kegagalan menyimpan armada | 42 |
| n43 | Memilih armada tujuan | 29 |
| n44 | Memilih Hapus Armada | 29 |
| n45 | Menampilkan konfirmasi penghapusan | 30 |
| n46 | Mengonfirmasi penghapusan | 31 |
| n47 | Memastikan armada tidak memiliki perjalanan aktif | 33 |
| n49 | Memeriksa riwayat perjalanan armada | 33 |
| n51 | Menonaktifkan armada | 35 |
| n52 | Menghapus data armada | 36 |
| n54 | Mencatat penghapusan atau penonaktifan armada | 38 |
| n55 | Memperbarui daftar armada | 40 |
| n56 | Menampilkan penolakan penghapusan armada | 43 |
| n57 | Menampilkan kegagalan menghapus armada | 44 |

Pesan 41–44 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-03 — kesesuaian skenario, activity dan class

Operasi class terkait: `profiles.simpanAkun()`, `profiles.hapusAkun()`, `audit_log.catatTindakan()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Admin membuka tab Pengguna dan memilih Tambah atau Ubah. | 1; 6; 16 |
| 2. Sistem menampilkan daftar akun dan formulir data pengguna. | 3–7; 17–19 |
| 3. Admin mengisi username, nama, peran, password, dan status sesuai tindakan, lalu menekan Simpan. | 8; 20 |
| 4. Sistem memeriksa username unik dan password minimal delapan karakter, kemudian menyimpan akun dan profil pengguna. | 9–15; 21–27 |
| 5. Sebagai pilihan lain, Admin memilih Hapus dan mengonfirmasi akun tujuan. | 28–30 |
| 6. Sistem menolak penghapusan akun sendiri. Akun dengan riwayat dinonaktifkan; akun tanpa riwayat dapat dihapus. | 31–37; 45 |
| 7. Sistem memperbarui daftar pengguna dan mencatat tindakan administratif. | 13–15; 25–27; 38–40 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka tab Pengguna | 1 |
| n2 | Menampilkan daftar pengguna | 5 |
| n3 | Membaca daftar pengguna | 5 |
| n7 | Memilih Tambah Pengguna | 6 |
| n8 | Menampilkan formulir pengguna | 7 |
| n9 | Mengisi username, nama, dan peran | 8 |
| n10 | Mengisi password dan status akun | 8 |
| n11 | Menekan Simpan | 8 |
| n12 | Memeriksa keunikan username | 9 |
| n13 | Memeriksa password minimal 8 karakter | 9 |
| n15 | Membuat akun login | 10 |
| n17 | Menyimpan profil pengguna | 11 |
| n19 | Mencatat penambahan pengguna | 13 |
| n20 | Memperbarui daftar pengguna | 15 |
| n21 | Menampilkan kesalahan data pengguna | 41 |
| n22 | Menampilkan kegagalan membuat akun | 42 |
| n23 | Mencoba membatalkan akun baru | 43 |
| n24 | Menampilkan kegagalan menyimpan profil | 44 |
| n28 | Memilih pengguna tujuan | 16 |
| n29 | Memilih Ubah Pengguna | 16 |
| n30 | Menampilkan formulir pengguna | 19 |
| n31 | Mengubah identitas, peran, atau status | 20 |
| n32 | Mengisi password baru jika diperlukan | 20 |
| n33 | Menekan Simpan | 20 |
| n34 | Memeriksa perlindungan akun sendiri | 22 |
| n35 | Memeriksa keunikan username | 21 |
| n36 | Memeriksa password baru jika diisi | 21 |
| n38 | Memperbarui identitas login yang diubah | 22 |
| n39 | Menyimpan perubahan profil | 23 |
| n40 | Menyesuaikan akses status aktif akun | 22 |
| n42 | Mencatat perubahan pengguna | 25 |
| n43 | Memperbarui daftar pengguna | 27 |
| n44 | Menampilkan kesalahan data pengguna | 41 |
| n45 | Menampilkan kegagalan menyimpan pengguna | 44 |
| n49 | Memilih pengguna tujuan | 28 |
| n50 | Memilih Hapus Pengguna | 28 |
| n51 | Menampilkan konfirmasi penghapusan | 29 |
| n52 | Mengonfirmasi penghapusan | 30 |
| n53 | Memastikan akun tujuan bukan akun sendiri | 32 |
| n55 | Memeriksa riwayat operasional akun | 33 |
| n57 | Menonaktifkan profil pengguna | 35 |
| n58 | Memblokir akses login | 36 |
| n59 | Menghapus akun login | 37 |
| n60 | Menghapus profil melalui relasi akun | 37 |
| n62 | Mencatat penghapusan atau penonaktifan pengguna | 38 |
| n63 | Memperbarui daftar pengguna | 40 |
| n64 | Menampilkan penolakan menghapus akun sendiri | 45 |
| n65 | Menampilkan kegagalan menghapus pengguna | 46 |

Pesan 41–46 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-04 — kesesuaian skenario, activity dan class

Operasi class terkait: `sopir.simpan()`, `sopir.hapus()`, `jadwal_pengangkutan.simpan()`, `audit_log.catatTindakan()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Admin membuka tab Sopir dan memilih Tambah atau Ubah. | 1; 6; 17 |
| 2. Sistem menampilkan daftar sopir dan formulir pengisian data. | 3–7; 18–20 |
| 3. Admin memilih akun login dan armada, mengisi nama, nomor HP opsional, personil sesuai jenis armada, serta status, lalu menekan Simpan. | 8; 21 |
| 4. Sistem memvalidasi data, peran akun, dan penugasan armada agar tidak dipakai sopir lain, lalu menyimpan data. | 9–13; 22–26 |
| 5. Saat data sopir berubah, sistem menyelaraskan nama, armada, dan personil pada jadwal yang terkait. | 27–28 |
| 6. Sebagai pilihan lain, Admin memilih Hapus dan mengonfirmasi data sopir. | 32–34 |
| 7. Sistem memproses penghapusan data operasional sopir dan memperbarui daftar. | 35–40 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka tab Sopir | 1 |
| n2 | Menampilkan daftar sopir | 5 |
| n3 | Membaca daftar sopir | 5 |
| n7 | Memilih Tambah Sopir | 6 |
| n8 | Menampilkan formulir sopir | 7 |
| n9 | Memilih akun Sopir dan armada | 8 |
| n10 | Mengisi nama, kontak, personil, dan status | 8 |
| n11 | Menekan Simpan | 8 |
| n12 | Memeriksa peran akun Sopir | 10 |
| n13 | Memeriksa hubungan akun dan armada | 10 |
| n14 | Memeriksa nomor HP dan personil | 9 |
| n16 | Menyimpan data sopir baru | 12 |
| n18 | Mencatat penambahan sopir | 14 |
| n19 | Memperbarui daftar sopir | 16 |
| n20 | Menampilkan kesalahan data sopir | 41 |
| n21 | Menampilkan kegagalan menyimpan sopir | 42 |
| n25 | Memilih sopir tujuan | 17 |
| n26 | Memilih Ubah Sopir | 17 |
| n27 | Menampilkan formulir sopir | 20 |
| n28 | Memilih akun Sopir dan armada | 21 |
| n29 | Mengubah nama, kontak, personil, dan status | 21 |
| n30 | Menekan Simpan | 21 |
| n31 | Memeriksa peran akun Sopir | 23 |
| n32 | Memeriksa hubungan akun dan armada | 23 |
| n33 | Memeriksa nomor HP dan personil | 22 |
| n35 | Menyimpan perubahan sopir | 25 |
| n37 | Menyelaraskan jadwal jika armada tersedia | 27 |
| n38 | Mencatat perubahan sopir | 29 |
| n39 | Memperbarui daftar sopir | 31 |
| n40 | Menampilkan kesalahan data sopir | 41 |
| n41 | Menampilkan kegagalan menyimpan sopir | 42 |
| n45 | Memilih sopir tujuan | 32 |
| n46 | Memilih Hapus Sopir | 32 |
| n47 | Menampilkan konfirmasi penghapusan | 33 |
| n48 | Mengonfirmasi penghapusan | 34 |
| n49 | Memeriksa data sopir tujuan | 35 |
| n51 | Menghapus data operasional sopir | 36 |
| n53 | Mencatat penghapusan sopir | 38 |
| n54 | Memperbarui daftar sopir | 40 |
| n55 | Menampilkan data sopir tidak ditemukan | 43 |
| n56 | Menampilkan kegagalan menghapus sopir | 44 |

Pesan 41–44 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-05 — kesesuaian skenario, activity dan class

Operasi class terkait: `tps.simpan()`, `tps.hapusAtauNonaktifkan()`, `audit_log.catatTindakan()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Admin membuka tab TPS, kemudian mencari atau memfilter lokasi. | 1 |
| 2. Sistem menampilkan daftar TPS beserta alamat, jenis, dan statusnya. | 3–5 |
| 3. Admin memilih Tambah atau Ubah, melengkapi nama, alamat, jenis kontainer, dan status, lalu menekan Simpan. | 6–9; 15–20 |
| 4. Sistem memvalidasi data TPS dan menyimpan penambahan atau perubahan. | 10–14; 21–25 |
| 5. Sebagai pilihan lain, Admin memilih Hapus dan mengonfirmasi lokasi tujuan. | 26–28 |
| 6. Sistem memproses penghapusan. Jika hubungan riwayat aduan menghalangi penghapusan, sistem menonaktifkan TPS. | 29–34 |
| 7. Sistem memperbarui daftar TPS dan pilihan lokasi yang digunakan aplikasi. | 35–37 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka tab TPS | 1 |
| n2 | Menampilkan daftar TPS | 5 |
| n3 | Membaca daftar TPS | 5 |
| n7 | Memilih Tambah TPS | 6 |
| n8 | Menampilkan formulir TPS | 7 |
| n9 | Mengisi nama, alamat, jenis, dan status | 8 |
| n10 | Menekan Simpan | 8 |
| n11 | Memeriksa kelengkapan data TPS | 9 |
| n12 | Memeriksa keunikan nama TPS | 9 |
| n14 | Menyimpan TPS baru | 10 |
| n16 | Mencatat penambahan TPS | 12 |
| n17 | Memperbarui daftar TPS | 14 |
| n18 | Menampilkan kesalahan data TPS | 38 |
| n19 | Menampilkan kegagalan menyimpan TPS | 39 |
| n23 | Memilih TPS tujuan | 15 |
| n24 | Memilih Ubah TPS | 15 |
| n25 | Menampilkan formulir TPS | 18 |
| n26 | Mengubah nama, alamat, jenis, dan status | 19 |
| n27 | Menekan Simpan | 19 |
| n28 | Memeriksa kelengkapan data TPS | 20 |
| n29 | Memeriksa keunikan nama TPS | 20 |
| n31 | Menyimpan perubahan TPS | 21 |
| n33 | Mencatat perubahan TPS | 23 |
| n34 | Memperbarui daftar TPS | 25 |
| n35 | Menampilkan kesalahan data TPS | 38 |
| n36 | Menampilkan kegagalan menyimpan TPS | 39 |
| n40 | Memilih TPS tujuan | 26 |
| n41 | Memilih Hapus TPS | 26 |
| n42 | Menampilkan konfirmasi penghapusan | 27 |
| n43 | Mengonfirmasi penghapusan | 28 |
| n44 | Memeriksa keterikatan riwayat aduan | 30 |
| n46 | Menonaktifkan TPS | 32 |
| n47 | Menghapus data TPS | 33 |
| n48 | Mencatat penghapusan TPS | 35 |
| n50 | Memperbarui daftar TPS | 37 |
| n51 | Menampilkan kegagalan menghapus TPS | 40 |

Pesan 38–40 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-06 — kesesuaian skenario, activity dan class

Operasi class terkait: `jadwal_pengangkutan.simpan()`, `jadwal_pengangkutan.hapus()`, `jadwal_pengangkutan.hitungFrekuensi()`, `audit_log.catatTindakan()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Admin membuka tab Jadwal dan memilih Tambah atau Ubah. | 1; 6; 19 |
| 2. Sistem menampilkan formulir beserta pilihan sopir dan TPS. | 3–7; 20–22 |
| 3. Admin memilih sopir, TPS, minimal satu hari Senin–Minggu, dan sesi pengangkutan, lalu menekan Simpan. | 8; 23 |
| 4. Sistem mengambil armada/personil sopir, memeriksa data serta duplikasi TPS dalam tahun jadwal, dan menghitung frekuensi mingguan. | 9–13; 24–28 |
| 5. Sistem menyimpan jadwal dan menampilkan perubahan pada daftar jadwal. | 14–18; 29–33 |
| 6. Sebagai pilihan lain, Admin memilih Hapus dan mengonfirmasi jadwal. | 34–36 |
| 7. Sistem menghapus jadwal pilihan serta memperbarui daftar. | 37–42 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka tab Jadwal | 1 |
| n2 | Menampilkan daftar jadwal | 5 |
| n3 | Membaca daftar jadwal | 5 |
| n7 | Memilih Tambah Jadwal | 6 |
| n8 | Menampilkan formulir jadwal | 7 |
| n9 | Memilih sopir dan TPS | 8 |
| n10 | Memilih hari dan sesi pengangkutan | 8 |
| n11 | Menekan Simpan | 8 |
| n12 | Memeriksa sopir beserta akun aktif | 10 |
| n13 | Memeriksa armada tugas sopir | 10 |
| n14 | Memeriksa hari dan duplikasi TPS | 9 |
| n16 | Mengambil armada dan personil sopir | 11 |
| n17 | Menghitung frekuensi mingguan | 13 |
| n18 | Menyimpan jadwal baru | 14 |
| n20 | Mencatat penambahan jadwal | 16 |
| n21 | Memperbarui daftar jadwal | 18 |
| n22 | Menampilkan kesalahan data jadwal | 43 |
| n23 | Menampilkan kegagalan menyimpan jadwal | 44 |
| n27 | Memilih jadwal tujuan | 19 |
| n28 | Memilih Ubah Jadwal | 19 |
| n29 | Menampilkan formulir jadwal | 22 |
| n30 | Memilih sopir dan TPS | 23 |
| n31 | Memilih hari dan sesi pengangkutan | 23 |
| n32 | Menekan Simpan | 23 |
| n33 | Memeriksa sopir beserta akun aktif | 25 |
| n34 | Memeriksa armada tugas sopir | 25 |
| n35 | Memeriksa hari dan duplikasi TPS | 24 |
| n37 | Mengambil armada dan personil sopir | 26 |
| n38 | Menghitung frekuensi mingguan | 28 |
| n39 | Menyimpan perubahan jadwal | 29 |
| n41 | Mencatat perubahan jadwal | 31 |
| n42 | Memperbarui daftar jadwal | 33 |
| n43 | Menampilkan kesalahan data jadwal | 43 |
| n44 | Menampilkan kegagalan menyimpan jadwal | 44 |
| n48 | Memilih jadwal tujuan | 34 |
| n49 | Memilih Hapus Jadwal | 34 |
| n50 | Menampilkan konfirmasi penghapusan | 35 |
| n51 | Mengonfirmasi penghapusan | 36 |
| n52 | Memeriksa data jadwal tujuan | 37 |
| n54 | Menghapus jadwal pilihan | 38 |
| n56 | Mencatat penghapusan jadwal | 40 |
| n57 | Memperbarui daftar jadwal | 42 |
| n58 | Menampilkan data jadwal tidak ditemukan | 45 |
| n59 | Menampilkan kegagalan menghapus jadwal | 46 |

Pesan 43–46 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-07 — kesesuaian skenario, activity dan class

Sistem menggunakan `sopir.lihatJadwal()` untuk penugasan pribadi dan `jadwal_pengangkutan.lihatJadwal()` untuk membaca jadwal. Pesan 1–5 berlaku untuk Sopir, 6–12 untuk Kepala Bidang, dan 13–19 untuk Masyarakat. Setiap aktor mengikuti satu jalur. Saat halaman Jadwal Armada dibuka, hari ini (WIB) menjadi pilihan awal.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Sopir membuka Jadwal Saya. Kepala Bidang atau Masyarakat membuka Jadwal Armada. | 1, 6, 13 |
| 2. Sistem menandai tugas hari ini pada jadwal pribadi Sopir. Pada Jadwal Armada, sistem menampilkan jadwal hari ini (WIB). | 2–5, 7–12, 14–19 |
| 3. Sopir memeriksa tugasnya. Kepala Bidang atau Masyarakat dapat memilih hari atau tanggal lain. | 5, 8, 15 |
| 4. Sistem menampilkan TPS, jenis armada, dan sesi. Sopir juga melihat hari tugas dan pelat nomor. Kepala Bidang juga melihat pelat nomor dan nama pengemudi. | 3–5, 9–12, 16–19 |
| 5. Kepala Bidang atau Masyarakat dapat memilih Hari Ini. | 8, 15 |
| 6. Sistem kembali menampilkan jadwal hari ini (WIB) sesuai hak akses dalam bentuk kartu atau tabel. | 9–12, 16–19 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Memilih menu jadwal sesuai peran | 1, 6, 13 |
| n2 | Memeriksa peran Sopir | 2, 6, 13 |
| n4 | Membuka Jadwal Saya setelah login | 1 |
| n5 | Memeriksa akun Sopir | 2 |
| n6 | Mengambil jadwal pribadi | 3 |
| n8 | Menandai hari berjalan menurut WIB | 5 |
| n9 | Memeriksa ketersediaan tugas | 4 |
| n11 | Menampilkan TPS, pelat, jenis armada, hari, dan sesi | 4–5 |
| n12 | Menampilkan jadwal masih kosong | 20 |
| n14 | Menampilkan kegagalan memuat jadwal | 22 |
| n16 | Membuka Jadwal Armada | 6, 13 |
| n17 | Menampilkan hari ini (WIB) | 7, 14 |
| n18 | Memilih hari, tanggal, atau Hari Ini | 8, 15 |
| n19 | Memeriksa tanggal pilihan | 9, 16 |
| n21 | Memuat jadwal sesuai hak akses | 10, 17 |
| n23 | Memeriksa ketersediaan jadwal | 11, 18 |
| n32 | Memeriksa akses Masyarakat | 9, 13, 17 |
| n25 | Menampilkan TPS, jenis armada, sesi, pelat, dan pengemudi untuk Kepala Bidang | 11–12 |
| n26 | Menampilkan TPS, jenis armada, dan sesi untuk Masyarakat tanpa login | 18–19 |
| n27 | Menampilkan jadwal masih kosong | 20 |
| n28 | Membaca jadwal sesuai peran | 5, 12, 19 |
| n29 | Menampilkan kesalahan tanggal | 21 |
| n30 | Menampilkan kegagalan memuat jadwal | 22 |

Pesan 20–22 hanya berlaku jika jadwal kosong, tanggal tidak valid, atau data gagal dimuat. Sopir kembali ke Jadwal Saya. Kepala Bidang dan Masyarakat kembali ke pilihan tanggal. Setelah jadwal tampil, ketiga jalur berakhir di n28 dengan satu panah menuju End.

### UC-08 — kesesuaian skenario, activity dan class

Operasi class terkait: `perjalanan.mulai()`, `lokasi_armada.catatPosisi()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Sopir membuka menu Mulai Perjalanan dan memeriksa unit serta lokasi tugas. | 1 |
| 2. Sistem menampilkan armada dan jadwal hari ini menurut WIB serta memeriksa GPS. | 2–5 |
| 3. Sopir mengaktifkan GPS dan mengizinkan akses lokasi pada peramban. | 6 |
| 4. Sistem memeriksa sinyal lokasi dan mengizinkan pengajuan perjalanan setelah GPS tersedia. | 7; 18 |
| 5. Sopir menekan tombol Mulai Perjalanan Armada. | 8 |
| 6. Sistem memeriksa jadwal, sesi operasional, tugas tersisa, dan ketersediaan armada, lalu mencatat waktu mulai. | 9–13 |
| 7. Sistem membuat perjalanan berstatus berjalan, mengubah armada menjadi beroperasi, dan membuka halaman perjalanan. Sistem mengirim titik GPS valid selama halaman tetap terbuka. | 12–17 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka Mulai Perjalanan | 1 |
| n2 | Menampilkan armada tugas | 5 |
| n3 | Menampilkan jadwal hari ini WIB | 5 |
| n4 | Mengaktifkan GPS | 6 |
| n5 | Mengizinkan akses lokasi | 6 |
| n6 | Memeriksa penerimaan posisi GPS | 7 |
| n8 | Menekan Mulai Perjalanan Armada | 8 |
| n9 | Memeriksa jadwal dan sesi tugas | 9 |
| n10 | Memeriksa TPS yang belum diangkut | 9 |
| n11 | Memeriksa ketersediaan armada | 9 |
| n12 | Memeriksa perjalanan aktif sopir | 9 |
| n14 | Mencatat perjalanan beserta waktu mulai | 12 |
| n16 | Mengubah armada menjadi beroperasi | 12 |
| n17 | Membuka halaman perjalanan | 14 |
| n18 | Memulai pencatatan posisi GPS | 15 |
| n19 | Menjaga halaman perjalanan terbuka | 15 |
| n20 | Meminta GPS dan izin lokasi diaktifkan | 18 |
| n21 | Menampilkan penolakan memulai perjalanan | 19 |
| n22 | Menampilkan kegagalan pencatatan | 20 |

Pesan 18–21 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-09 — kesesuaian skenario, activity dan class

Operasi class terkait: `bukti_pengangkutan.unggah()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Sopir membuka Unggah Bukti dan memilih TPS yang telah diangkut. | 1; 5 |
| 2. Sistem menampilkan pilihan TPS sesuai jadwal hari ini dan armada perjalanan. | 2–4 |
| 3. Sopir mengambil atau memilih foto serta mengisi catatan opsional. | 5 |
| 4. Sistem menampilkan pratinjau, mengompresi foto, dan memeriksa ukuran serta format berkas. | 6; 10 |
| 5. Sopir menekan tombol unggah foto bukti. | 7 |
| 6. Sistem memastikan perjalanan masih aktif, TPS sesuai jadwal, dan belum ada bukti TPS yang sama dalam perjalanan tersebut. | 8–10 |
| 7. Sistem menyimpan foto pada penyimpanan privat serta data TPS, perjalanan, waktu, dan koordinat jika tersedia. Bukti berstatus menunggu validasi petugas. | 11–14 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka Unggah Bukti | 1 |
| n2 | Menampilkan TPS terjadwal tanpa bukti | 4 |
| n3 | Memilih TPS yang telah diangkut | 5 |
| n4 | Mengambil atau memilih foto | 5 |
| n5 | Mengisi catatan opsional | 5 |
| n6 | Mengompresi foto | 6 |
| n7 | Menampilkan pratinjau foto | 6 |
| n8 | Menekan Unggah Foto Bukti | 7 |
| n9 | Memeriksa JPG/PNG/WebP maksimal 5 MB | 10 |
| n10 | Memeriksa perjalanan aktif milik Sopir | 8 |
| n11 | Memeriksa kesesuaian jadwal TPS | 10 |
| n12 | Memeriksa duplikasi bukti TPS | 10 |
| n14 | Mengunggah foto ke penyimpanan privat | 11 |
| n16 | Mencatat TPS, perjalanan, waktu, dan lokasi | 12 |
| n18 | Menetapkan status menunggu validasi | 13 |
| n19 | Memperbarui jumlah foto bukti | 14 |
| n20 | Menampilkan kesalahan data bukti | 15 |
| n21 | Menampilkan kegagalan unggah foto | 16 |
| n22 | Membersihkan foto yang gagal dicatat | 17 |
| n23 | Menampilkan kegagalan mencatat bukti | 18 |

Pesan 15–18 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-10 — kesesuaian skenario, activity dan class

Operasi class terkait: `perjalanan.akhiri()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Sopir memilih menu Akhiri Perjalanan pada halaman perjalanan aktif. | 1 |
| 2. Sistem menampilkan ringkasan perjalanan, waktu mulai, dan jumlah foto bukti. | 2–4 |
| 3. Sopir memeriksa ringkasan, mengisi catatan akhir opsional, lalu menekan Konfirmasi Selesai & Kembali ke Garasi. | 5 |
| 4. Sistem memeriksa kepemilikan perjalanan, status aktif, dan keberadaan minimal satu foto bukti. | 6–7 |
| 5. Sistem mencatat waktu selesai dan ringkasan, mengubah perjalanan menjadi selesai serta armada menjadi garasi. | 8–9 |
| 6. Sistem mengarahkan sopir ke Dashboard Sopir dan menghentikan pelacakan perjalanan tersebut. | 10–11 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Kembali ke garasi | 1 |
| n2 | Memilih Akhiri Perjalanan | 1 |
| n3 | Menampilkan ringkasan perjalanan | 4 |
| n4 | Menampilkan jumlah foto bukti | 4 |
| n5 | Memeriksa ringkasan perjalanan | 5 |
| n6 | Mengisi catatan akhir opsional | 5 |
| n7 | Menekan Konfirmasi Selesai | 5 |
| n8 | Memeriksa kepemilikan perjalanan | 6 |
| n9 | Memeriksa status perjalanan aktif | 6 |
| n10 | Memeriksa minimal satu foto bukti | 6 |
| n12 | Mencatat waktu selesai dan ringkasan | 8 |
| n13 | Mengubah perjalanan menjadi selesai | 8 |
| n15 | Mengubah status armada menjadi garasi | 8 |
| n16 | Menghentikan pelacakan GPS | 10 |
| n17 | Membuka Dashboard Sopir | 11 |
| n18 | Menampilkan penolakan penyelesaian | 12 |
| n19 | Menampilkan kegagalan penyelesaian | 13 |

Pesan 12–13 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-11 — kesesuaian skenario, activity dan class

Operasi class terkait: `aduan.kirim()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Masyarakat membuka Buat Aduan, lalu memilih kecamatan dan TPS. | 1 |
| 2. Sistem menampilkan formulir serta daftar TPS aktif sesuai kecamatan. | 2–4 |
| 3. Masyarakat mengisi nama, nomor telepon, deskripsi, melampirkan foto, menyetujui pernyataan kebenaran data, dan menyelesaikan verifikasi keamanan. | 5; 7 |
| 4. Sistem menampilkan pratinjau foto, mengompresi foto, dan memeriksa kelengkapan isian. | 6 |
| 5. Masyarakat menekan tombol Kirim Aduan. | 7 |
| 6. Sistem memvalidasi data, foto JPG/PNG/WebP maksimal 5 MB, verifikasi keamanan, batas pengiriman, dan aduan aktif pada TPS. | 8–10 |
| 7. Sistem menyimpan foto dan aduan berstatus Baru, lalu menampilkan nomor laporan berformat SLP-YYMM-XXXXXXXX yang dapat disalin. | 11–14 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka Buat Aduan | 1 |
| n2 | Menampilkan formulir aduan | 4 |
| n3 | Memilih kecamatan | 1 |
| n4 | Menampilkan TPS aktif sesuai kecamatan | 2 |
| n5 | Memilih TPS tujuan | 5 |
| n6 | Mengisi identitas, kontak, dan deskripsi | 5 |
| n7 | Melampirkan foto lokasi sampah | 5 |
| n8 | Mengompresi foto | 6 |
| n9 | Menampilkan pratinjau foto | 6 |
| n10 | Menyetujui pernyataan kebenaran data | 7 |
| n11 | Menyelesaikan verifikasi keamanan | 7 |
| n12 | Menekan Kirim Aduan | 7 |
| n13 | Memeriksa kelengkapan isian | 8 |
| n14 | Memeriksa JPG/PNG/WebP maksimal 5 MB | 8 |
| n15 | Memeriksa verifikasi keamanan | 8 |
| n16 | Memeriksa batas lima aduan per jam/IP | 9 |
| n17 | Memeriksa aduan aktif pada TPS | 9 |
| n19 | Mengunggah foto privat | 11 |
| n21 | Menyimpan aduan berstatus Baru | 12 |
| n23 | Menampilkan nomor SLP-YYMM-XXXXXXXX | 14 |
| n24 | Menyimpan nomor laporan | 14 |
| n25 | Menampilkan kesalahan pada formulir | 15 |
| n26 | Menampilkan kegagalan unggah foto | 16 |
| n27 | Membersihkan foto yang gagal dicatat | 17 |
| n28 | Menampilkan kegagalan menyimpan aduan | 18 |

Pesan 15–18 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-12 — kesesuaian skenario, activity dan class

Operasi class terkait: `aduan.lihatHasil()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Masyarakat membuka menu Melihat Aduan. | 1 |
| 2. Sistem menampilkan daftar aduan, kolom pencarian, dan filter TPS. | 2–7 |
| 3. Masyarakat mengetik nomor laporan, nama TPS, atau lokasi, serta memilih filter TPS bila diperlukan. | 8 |
| 4. Sistem menyaring daftar sesuai teks pencarian dan TPS tanpa menunggu tombol kirim. | 9 |
| 5. Masyarakat membaca kartu aduan yang sesuai. | 10 |
| 6. Sistem menampilkan tanggal, lokasi, serta status Baru Dilaporkan, Sedang Ditangani, Selesai Diangkut, atau Laporan Ditolak. | 10 |
| 7. Masyarakat membaca respon dan membuka foto bukti penanganan jika tersedia. | 11 |
| 8. Sistem menampilkan riwayat respon publik serta bukti terkait, tanpa nama/telepon pelapor maupun catatan internal. | 12 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka menu Melihat Aduan | 1 |
| n2 | Memuat daftar aduan publik | 2 |
| n4 | Menampilkan pencarian dan filter TPS | 7 |
| n5 | Mengisi nomor laporan, TPS, atau lokasi | 8 |
| n6 | Memilih filter TPS jika diperlukan | 8 |
| n7 | Menyaring daftar secara langsung | 9 |
| n8 | Memeriksa hasil pencarian | 9 |
| n10 | Menampilkan tanggal, lokasi, dan status | 10 |
| n11 | Menampilkan respon publik jika tersedia | 12 |
| n12 | Menampilkan bukti publik jika tersedia | 12 |
| n13 | Menampilkan hasil pencarian kosong | 13 |
| n14 | Menampilkan pilihan Reset Filter | 13 |
| n15 | Membaca hasil pencarian aduan | 10 |
| n16 | Menampilkan kegagalan memuat aduan | 14 |

Pesan 13–14 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-13 — kesesuaian skenario, activity dan class

Operasi class terkait: `lokasi_armada.lihatPosisiTerbaru()`, `lokasi_armada.lihatRiwayat()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Kepala Bidang membuka Pemantauan, atau Masyarakat membuka Peta Armada. | 1; 11 |
| 2. Sistem memuat posisi armada. Halaman internal juga menampilkan ringkasan status dan daftar perjalanan aktif. | 2–5; 12–15 |
| 3. Aktor memilih penanda atau armada pada peta. | 6; 20 |
| 4. Sistem menampilkan posisi, jenis armada, dan waktu pembaruan. Peta publik menyamarkan plat nomor dan tidak menampilkan identitas sopir. | 7; 21 |
| 5. Kepala Bidang memilih tanggal riwayat atau kembali ke tampilan Live. | 16 |
| 6. Sistem menampilkan jejak per perjalanan pada tanggal WIB pilihan, atau memperbarui posisi aktif pada tampilan Live. | 17–19 |
| 7. Sistem memperbarui informasi ketika menerima data posisi terbaru. | 8–10; 22–24 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka fitur pemantauan | 1 |
| n2 | Memeriksa penggunaan peta publik | 1 |
| n4 | Membuka Peta Armada | 1 |
| n5 | Mengambil posisi armada terbaru | 2 |
| n6 | Menyaring posisi lebih dari 10 menit | 4 |
| n7 | Menyamarkan plat nomor armada | 4 |
| n8 | Menyembunyikan identitas Sopir | 4 |
| n9 | Memeriksa ketersediaan posisi | 3 |
| n11 | Menampilkan penanda armada | 5 |
| n12 | Memilih penanda armada | 6 |
| n13 | Menampilkan jenis dan waktu posisi | 7 |
| n14 | Menampilkan peta tanpa penanda terkait | 25 |
| n15 | Membaca informasi pada peta | 7 |
| n18 | Membuka Pemantauan | 11 |
| n19 | Memeriksa akses Kepala Bidang | 12 |
| n20 | Memuat ringkasan status armada | 13 |
| n21 | Memuat daftar perjalanan aktif | 13 |
| n22 | Memilih Live atau tanggal riwayat | 16 |
| n23 | Memuat posisi atau jejak tanggal WIB | 17 |
| n24 | Memeriksa ketersediaan posisi | 18 |
| n26 | Menampilkan posisi atau jejak perjalanan | 19 |
| n27 | Memilih armada pada peta | 20 |
| n28 | Menampilkan rincian armada sesuai akses | 21 |
| n29 | Menampilkan peta tanpa penanda terkait | 25 |
| n30 | Memeriksa perkembangan pengangkutan | 21 |
| n31 | Memperbarui posisi sesuai hak akses saat data diterima | 8–10, 22–24 |

Pesan 25–26 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-14 — kesesuaian skenario, activity dan class

Operasi class terkait: `bukti_pengangkutan.validasi()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Kepala Bidang membuka Galeri dan memilih filter tanggal, armada, sopir, TPS, atau status validasi. | 1 |
| 2. Sistem menampilkan foto dan data bukti sesuai filter melalui akses foto sementara. | 2–5 |
| 3. Kepala Bidang memilih foto dan memeriksa lokasi, waktu, serta hasil pengangkutan. | 6 |
| 4. Sistem memperbesar foto dan menampilkan rincian bukti serta catatan milik foto tersebut. | 7 |
| 5. Kepala Bidang memilih Valid atau Tidak Valid, mengisi catatan opsional, lalu menyimpan validasi. | 8 |
| 6. Sistem menyimpan status, catatan, nama pemeriksa, dan waktu pemeriksaan. | 9–11 |
| 7. Sistem memperbarui Galeri. Saat aktor berpindah foto, sistem menampilkan catatan tersimpan milik foto tujuan. | 12–14 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka Galeri | 1 |
| n2 | Memilih filter bukti | 1 |
| n3 | Memuat bukti sesuai filter | 2 |
| n4 | Memeriksa ketersediaan foto | 3 |
| n6 | Memilih foto yang diperiksa | 6 |
| n7 | Memperbesar foto terpilih | 7 |
| n8 | Menampilkan lokasi, waktu, dan armada | 7 |
| n9 | Menampilkan Sopir dan catatan foto | 7 |
| n10 | Memeriksa hasil pengangkutan | 6 |
| n11 | Memilih Valid atau Tidak Valid | 8 |
| n12 | Mengisi catatan opsional | 8 |
| n13 | Menekan Simpan Validasi | 8 |
| n14 | Memeriksa data validasi | 9 |
| n15 | Menyimpan status dan catatan | 10 |
| n17 | Mencatat pemeriksa dan waktu | 10 |
| n18 | Memperbarui Galeri | 12 |
| n19 | Menampilkan foto kosong atau gagal dimuat | 15 |
| n20 | Menampilkan kegagalan menyimpan validasi | 16 |

Pesan 15–16 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-15 — kesesuaian skenario, activity dan class

Operasi class terkait: `respon_aduan.kirimRespon()`, `aduan.perbaruiStatus()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Kepala Bidang membuka daftar aduan dan mencari laporan melalui filter atau nomor laporan. | 1 |
| 2. Sistem menampilkan aduan masuk beserta status dan tanggalnya. | 2–4 |
| 3. Kepala Bidang memilih satu aduan dan memeriksa foto serta keterangannya. | 5 |
| 4. Sistem menampilkan detail TPS, informasi pelapor, foto, dan riwayat respon. | 6–8 |
| 5. Kepala Bidang memilih status, mengisi catatan, menentukan Tampilkan ke Publik, dan mengirim respon. Saat menyelesaikan aduan, Kepala Bidang dapat memilih bukti foto valid. | 9 |
| 6. Sistem memvalidasi isian, menyimpan respon, petugas, serta waktu, lalu memperbarui status aduan. Bukti yang sesuai dapat terhubung ke respon. | 10–17 |
| 7. Sistem menampilkan riwayat terbaru dan menyediakan respon berstatus publik pada menu Melihat Aduan. | 18–19 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka Aduan Masyarakat | 1 |
| n2 | Menampilkan daftar aduan masuk | 4 |
| n3 | Mencari nomor laporan atau memakai filter | 1 |
| n4 | Memilih aduan tujuan | 5 |
| n5 | Menampilkan pelapor, TPS, dan foto | 8 |
| n6 | Menampilkan riwayat respon | 8 |
| n7 | Memeriksa foto dan keterangan aduan | 5 |
| n8 | Memilih status Diproses/Selesai/Ditolak | 9 |
| n9 | Mengisi catatan respon | 9 |
| n10 | Menentukan Tampilkan ke Publik | 9 |
| n11 | Memilih bukti valid opsional | 9 |
| n12 | Menekan Kirim Respon | 9 |
| n13 | Memeriksa status dan catatan | 10 |
| n14 | Memeriksa konflik aduan aktif TPS | 11 |
| n15 | Memeriksa bukti terkait | 13 |
| n17 | Menyimpan respon beserta petugas dan waktu | 15 |
| n18 | Memperbarui status aduan | 16 |
| n20 | Memeriksa pilihan keterbukaan respon | 18 |
| n22 | Menyediakan respon pada Melihat Aduan | 18 |
| n23 | Membatasi catatan untuk petugas internal | 18 |
| n24 | Menampilkan riwayat dan status terbaru | 19 |
| n25 | Menampilkan kesalahan data respon | 20 |
| n26 | Menampilkan kegagalan menyimpan respon | 21 |

Pesan 20–21 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

### UC-16 — kesesuaian skenario, activity dan class

Operasi terkait meliputi `laporan_operasional.simpan()`, `laporan_operasional.eksporExcel(bulan, tahun)`, dan `bukti_pengangkutan.validasi()`. Data operasional dicatat per kegiatan. Rekap bulanan dapat dibuat dari data yang sudah tersimpan tanpa menginput ulang.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Kepala Bidang membuka Laporan Bulanan dan, bila perlu, mengisi waktu, armada, personel, lokasi, biaya BBM, serta bukti atau catatan. | 1–4 |
| 2. Sistem memeriksa hak akses Kepala Bidang. Jika ada masukan baru, sistem memvalidasi dan menyimpan data operasional. | 2, 5–10 |
| 3. Kepala Bidang memilih bulan, tahun, dan cakupan sopir, lalu menekan Unduh Laporan (.xlsx). | 11 |
| 4. Sistem memeriksa hak akses, bulan, dan tahun. Sistem mengambil data satu bulan kalender dalam WIB dan memeriksa batas 10.000 baris. | 12–17 |
| 5. Sistem menyusun rekap bulanan yang memuat data operasional dan BBM, perjalanan dan bukti, serta jadwal pengangkutan. | 18 |
| 6. Sistem mengirim berkas Excel (.xlsx) ke perangkat Kepala Bidang. | 19 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka Laporan Bulanan | 1 |
| n2 | Menampilkan formulir operasional | 3 |
| n3 | Menampilkan opsi ekspor bulanan | 3 |
| n4 | Menentukan perlu tidaknya input data | 4 |
| n5 | Memeriksa pilihan input data | 4 |
| n7 | Mengisi waktu dan armada | 4 |
| n8 | Mengisi personel dan lokasi | 4 |
| n9 | Mengisi biaya BBM | 4 |
| n10 | Melampirkan bukti atau catatan opsional | 4 |
| n11 | Menekan Simpan | 4 |
| n12 | Memeriksa akses Kepala Bidang | 2 |
| n13 | Memvalidasi isian operasional | 5 |
| n15 | Menyimpan laporan operasional | 8 |
| n17 | Memperbarui daftar laporan | 10 |
| n18 | Memeriksa laporan tersimpan | 10 |
| n19 | Memilih bulan dan tahun laporan | 11 |
| n20 | Memilih satu atau semua sopir | 11 |
| n21 | Menekan Unduh Laporan (.xlsx) | 11 |
| n22 | Memeriksa akses Kepala Bidang | 12 |
| n23 | Memvalidasi bulan dan tahun pilihan | 12 |
| n24 | Mengambil data satu bulan kalender (WIB) | 13–16 |
| n25 | Memeriksa data dan batas 10.000 baris | 17 |
| n27 | Menyusun lembar operasional dan BBM | 18 |
| n28 | Menyusun lembar perjalanan dan bukti | 18 |
| n29 | Menyusun lembar jadwal pengangkutan | 18 |
| n30 | Menyusun berkas Excel bulanan | 18 |
| n32 | Mengirim laporan bulanan (.xlsx) | 19 |
| n33 | Menyimpan hasil unduhan | 19 |
| n34 | Menampilkan kesalahan laporan operasional | 20 |
| n35 | Menampilkan kegagalan penyimpanan laporan | 21 |
| n36 | Menampilkan kesalahan bulan, tahun, atau data | 22 |
| n37 | Menampilkan kegagalan ekspor | 23 |

Pesan 20–21 mengembalikan Kepala Bidang ke isian operasional jika data tidak valid atau gagal disimpan. Pesan 22–23 mengembalikan Kepala Bidang ke pilihan bulan dan tahun jika periode tidak valid, data kosong, jumlah baris melebihi 10.000, atau ekspor gagal. Hanya unduhan yang berhasil mencapai End.

### UC-17 — kesesuaian skenario, activity dan class

Operasi class terkait: `profiles.logout()`.

| Langkah skenario | Pesan sequence |
|---|---|
| 1. Pengguna memilih tombol Logout pada navigasi atau menu akun. | 1 |
| 2. Sistem memproses permintaan keluar dan mengakhiri sesi autentikasi. | 2 |
| 3. Sistem mengarahkan pengguna ke halaman login. | 3 |
| 4. Pengguna membuka kembali halaman internal setelah keluar. | 4 |
| 5. Sistem meminta pengguna login sebelum memberikan akses kembali. | 5–6 |

| Node activity | Aktivitas | Pesan sequence |
|---|---|---|
| n1 | Membuka menu akun atau navigasi | 1 |
| n2 | Memilih Logout | 1 |
| n3 | Mengirim permintaan keluar | 1 |
| n5 | Mengakhiri sesi autentikasi | 2 |
| n6 | Membuka halaman login | 3 |
| n7 | Membuka kembali halaman internal | 4 |
| n8 | Memeriksa sesi pengguna | 5 |
| n9 | Meminta login kembali | 6 |
| n10 | Menampilkan kegagalan koneksi logout | 7 |

Pesan 7–7 memuat penolakan, kegagalan atau pemulihan yang berlaku secara bersyarat; jalur ini tidak dijalankan setelah keberhasilan.

Seluruh 446 node aksi berteks pada 17 activity dan seluruh langkah bernomor skenario memiliki rujukan pesan.
## Acuan

`usecase.jpeg`, `skenariousecase.docx`, `activityusecase.drawio`, `classdiagram.drawio`, dan fungsi aplikasi terkait.
Model Rational Rose `perancangan.mdl` memuat struktur use case lama; penamaan yang digunakan adalah 17 skenario dan activity terbaru.
Pemetaan use case lama: Kelola Data Armada dan Pengguna diuraikan menjadi UC-02–UC-06; Melihat Posisi Armada Pengangkut Sampah menjadi jalur Masyarakat pada UC-13; Memantau Status Penanganan Aduan menjadi UC-12; Menggunggah Foto TPS yang sudah diangkut diselaraskan ejaannya dengan UC-09. Use case lain mengikuti tujuan dan aktor yang sama. UC-07 mengikuti skenario dan activity Jadwal terbaru.
Pemeriksaan merupakan pencocokan dokumen, model, sumber aplikasi, dan render; tidak menjalankan transaksi operasional atau mengubah database.
