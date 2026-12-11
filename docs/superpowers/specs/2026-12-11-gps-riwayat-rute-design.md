# Desain: Pelacakan GPS, jadwal Kabid, dan validasi foto

## Tujuan
Kabid dapat melihat jejak rute GPS per perjalanan dan jadwal armada berdasarkan hari. Sopir melihat ringkasan perjalanan berbasis GPS (jarak, kecepatan, serta elevasi bila tersedia). Galeri bukti harus menjaga catatan validasi tetap terkait ke foto yang benar saat berpindah foto. Riwayat GPS dan catatan yang tersimpan tetap utuh.

## Cakupan dan batasan
- Pelacakan tetap menggunakan tabel `lokasi_armada`; pertahankan seluruh titik lama. Migrasi hanya menambahkan metadata GPS nullable untuk titik baru; tidak menghapus atau mengubah titik lama.
- Ambil titik GPS valid paling sering setiap 5 detik; tolak akurasi lebih buruk dari 35 m dan kecepatan turunan di atas 130 km/jam. Titik yang ditolak tidak mengubah riwayat lama.
- Simpan waktu pengukuran GPS pada `direkam_at`; server membandingkan titik dengan titik perjalanan terakhir, termasuk setelah pelacak dimuat ulang. Waktu sensor boleh paling jauh 5 menit di belakang atau 30 detik di depan waktu server. Gerakan saat diam dalam batas ketidakpastian GPS tidak menambah jarak.
- Pisahkan garis menurut `perjalanan_id`, bukan `armada_id`, dan jangan hubungkan titik dengan jeda lebih dari 60 detik. Pertahankan tanggal WIB, Live/Realtime, marker, dan akses Kabid/Admin.
- Simpan akurasi, kecepatan sensor dan elevasi GPS nullable. Hitung jarak perjalanan dari koordinat GPS; tampilkan jarak, kecepatan, dan elevasi bila perangkat memberi nilai. Data historis yang tidak memiliki metadata tetap tampil dengan metrik yang tersedia.
- Tambahkan **Jadwal Armada** di sebelah kiri **Pemantauan** pada navbar Kabid. Pilihan tanggal menampilkan jadwal mingguan aktif hari itu dengan TPS/lokasi, armada, pengemudi, dan sesi.
- Tampilkan tab Senin–Minggu untuk pekan tanggal pilihan; saat membuka menu Jadwal Armada, hari ini WIB otomatis aktif. Pemilih tanggal tetap tersedia.
- Saat berpindah foto Galeri, muat catatan yang sudah tersimpan untuk foto aktif atau kosongkan bila belum ada; catatan draft foto sebelumnya tidak boleh ikut tervalidasi pada foto baru.
- Pilihan foto mengikuti ID; bila foto keluar dari hasil filter setelah validasi, tutup pratinjau agar catatannya tidak beralih ke foto lain.
- GPS bergantung pada izin dan halaman perjalanan tetap terbuka; browser tidak menjamin pelacakan saat halaman dihentikan di latar. Tidak termasuk map matching, leaderboard, sensor eksternal, atau ekspor baru.

## Pendekatan yang dipilih
**A — GPS asli (dipilih).** Pertahankan tabel dan alur yang ada, simpan metadata nullable, saring titik GPS buruk/lonjakan, pisahkan jejak per perjalanan, dan hitung metrik dari titik. Ini menjaga data lama, tidak memerlukan pencocokan layanan eksternal, dan memutus garis antarperjalanan.

**B — Pencocokan ke jaringan jalan.** Membuat garis lebih halus mengikuti jalan melalui layanan eksternal, tetapi bergantung pada cakupan peta, koneksi, dan kecocokan rute yang bisa salah; tidak dipilih.

**C — Tabel/halaman riwayat baru.** Menduplikasi penyimpanan dan UI, serta tidak diperlukan.

## Verifikasi yang direncanakan
- Uji penyaringan akurasi/lonjakan dan perhitungan jarak/kecepatan dengan fixture koordinat.
- Uji riwayat dipisahkan per perjalanan dan celah >60 detik tidak digambar sebagai garis; data lama tetap terlihat.
- Uji jadwal tanggal/hari dan sesi; halaman hanya tersedia untuk Kabid/Admin.
- Uji pindah foto memuat catatan tersimpan foto yang dipilih dan tidak membawa draft foto sebelumnya.
- Jalankan tes proyek, lint, dan build yang relevan.

## Keputusan implementasi tersisa
Gunakan komponen peta, navbar, skema jadwal mingguan, serta gaya yang sudah ada. Jangan menampilkan klaim akurasi lebih tinggi daripada GPS HP; GPS asli tidak menjamin garis tepat di tengah jalan.
