# Jadwal pribadi pada dashboard Sopir

Permintaan: setiap sopir melihat TPS, hari, sesi, armada, dan frekuensi mingguan yang ditetapkan admin untuk dirinya, termasuk ketika perjalanan sedang aktif.

Pemeriksaan menemukan database belum berisi master Sopir atau Jadwal. Penugasan saat ini memakai perbandingan nama, tanpa hubungan ke akun login. Pilihan implementasi adalah mempertahankan pencocokan nama atau memakai ID akun; dipilih ID karena nama dapat berubah atau sama dengan sopir lain.

Tambahkan `sopir.profile_id` yang unik dan `jadwal_pengangkutan.sopir_id`. Admin memilih akun login pada form Sopir, lalu memilih Sopir pada form Jadwal. Jadwal tersimpan dengan ID master tersebut. Migrasi hanya menghubungkan data lama yang cocok secara tunggal; data yang ambigu tidak ditebak. RLS memperbolehkan sopir aktif membaca jadwal yang terhubung ke akun aktifnya saja.

Dashboard menampilkan Jadwal Saya terpisah dari form mulai perjalanan agar jadwal tetap terlihat saat perjalanan aktif atau tidak ada tugas hari ini. Query gagal menampilkan pesan gagal muat, bukan pesan belum dijadwalkan. Semua query perjalanan/bukti dan validasi database memakai identitas yang sama.

Tidak menambahkan jadwal operasional nyata tanpa pilihan admin. Tidak mengubah aturan bukti, status perjalanan, atau GPS. UI Indonesia, WIB, responsif 320–1920 px. Tidak menambah dependensi.
