# Desain: Navigasi Kabid, Retensi Visual Aduan, Validasi Bukti, dan Loading

## Tujuan
Menyegarkan navbar publik, menyusun ulang navbar Kabid, memberi tanda pada aduan terbuka yang lebih dari tujuh hari, mengunci keputusan validasi bukti, dan menampilkan skeleton saat isi halaman Kabid dimuat.

## Cakupan
- Styling visual navbar publik di `frontend/src/components/layout/Navbar.tsx`; label, href, serta perilaku tidak berubah.
- Urutan `KabidNav`: Jadwal Armada, Pemantauan, Bukti Pengangkutan, Daftar Aduan, Laporan Operasional.
- Aduan berstatus `baru` atau `diproses` dengan umur lebih dari tujuh hari sejak `created_at` ditandai `Kedaluwarsa` di daftar Kabid. Ini hanya indikator visual; status aduan tetap, dan tidak ada data atau foto yang dihapus.
- Satu skeleton bersama di segmen `/kabid` untuk transisi/pemuatan halaman Kabid; header dan navbar bersama tetap ada.
- Validasi bukti hanya boleh berubah sekali dari `menunggu` menjadi `valid` atau `tidak_valid`. Status final yang sudah ada maupun yang ditetapkan nanti tidak bisa dibalik. Setelah berhasil, tutup modal foto dan tetap di menu/galeri Bukti Pengangkutan dengan filter yang sama.
- Batas waktu mengakhiri perjalanan tidak termasuk.

## Arah desain
Pertahankan palet hijau DLH, gaya komponen yang ada, fokus keyboard, drawer mobile, dan target sentuh. Skeleton memakai blok netral dengan bentuk yang menyerupai judul, filter, dan daftar/kartu; hormati ukuran layar kecil sampai desktop. Label kedaluwarsa tampil terpisah dari badge status agar tidak menyiratkan bahwa status database berubah.

## Pendekatan yang dipertimbangkan
1. **Perubahan minimal pada komponen dan satu migrasi (dipilih):** styling navbar publik, urut ulang array navigasi Kabid, hitung label aduan dari `created_at` dan status terbuka, gunakan `loading.tsx` pada segmen Kabid, dan tegakkan transisi validasi final di database serta server action. Migrasi hanya melindungi status bukti; tidak menghapus data aduan.
2. **Kunci status hanya di UI/server action:** lebih sedikit perubahan database, tetapi aturan bisa dilewati oleh klien terautentikasi yang memiliki izin UPDATE.
3. **Status kedaluwarsa/hapus otomatis di database:** menambah status bisnis atau penghapusan terjadwal. Tidak dipilih karena usia laporan tidak sama dengan hasil penanganan dan retensi masih menunggu keputusan DLH; penghapusan juga perlu membersihkan foto IDrive.

## Batasan dan verifikasi
- UI responsif 320–1920 px tanpa scroll horizontal; tautan dan fokus keyboard tetap berfungsi.
- Jangan mengubah status bisnis aduan, aturan waktu perjalanan, cron, atau penghapusan file.
- Pengecualian skema yang disetujui dalam rancangan ini hanya trigger database untuk mencegah perubahan status bukti yang sudah final; buat lewat migrasi. Jangan mengubah cron atau menghapus file.
- Uji batas umur tujuh hari dan status terbuka/selesai; uji update status bukti menunggu→valid/tidak valid dan penolakan perubahan status final (termasuk status yang sudah ada); uji modal tertutup setelah sukses dan galeri tetap di route/filter; uji urutan tautan, skeleton, lint, build, dan viewport mobile/desktop.

## Persetujuan
Cakupan gabungan disetujui pengguna pada 16 Desember 2026; implementasi menunggu persetujuan atas plan.
