# Container TPS dan navigasi Sopir

Admin dapat menandai Jenis TPS dengan checkbox Container opsional pada tambah/ubah TPS. Nilai boolean `is_container` disimpan, default false termasuk TPS lama, dan ditampilkan pada tabel/kartu. Validasi server menolak nilai selain boolean. Pilihan boolean dipakai karena hanya ada satu opsi; enum atau jenis tambahan tidak diperlukan. Desain Container disetujui pengguna melalui "lanjutkan".

Selesaikan permintaan navbar Sopir: Jadwal menuju `/sopir#jadwal`, Mulai Perjalanan menuju `/sopir#mulai-perjalanan`. Keduanya tampil bersama Dashboard dan Perjalanan pada header desktop dan navigasi bawah mobile. Target Mulai Perjalanan tetap ada ketika perjalanan aktif. Tautan hanya membuka bagian yang dituju; memulai perjalanan tetap melalui form yang sudah ada.

UI Indonesia, responsif 320–1920 px, keyboard dapat dipakai, target sentuh minimal 44 px. Gunakan komponen dan API yang sudah ada. Perubahan skema hanya melalui migrasi; pertahankan RLS serta data TPS lain dan semua pekerjaan pengguna yang sudah ada. Tanpa dependensi aplikasi baru, commit, push, atau deploy frontend.
