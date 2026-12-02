# Desain: Filter Aduan Otomatis dan Perbaikan Error

## Tujuan
Pada halaman `/kabid/aduan`, perubahan lokasi TPS, status, atau tanggal langsung memuat hasil yang sesuai tanpa tombol Filter. Halaman juga tidak menampilkan error fetch TPS maupun hydration saat tombol WhatsApp dirender.

## Cakupan
- Terapkan parameter filter pada setiap perubahan kontrol dan reset paginasi ke halaman pertama; tombol Reset tetap tersedia.
- Jaga URL tombol WhatsApp identik pada render awal server dan browser, lalu gunakan origin browser setelah hydration.
- Terapkan migrasi TPS yang telah ada di `supabase/migrations/20261116061307_tps_dan_batas_aduan.sql` ke proyek Supabase yang tersambung dengan akses baca hanya untuk pengguna terautentikasi.

## Batasan
- Pertahankan filter server-side, paginasi, RLS, dan perubahan lokal pengguna yang sudah ada; tabel TPS tidak memberi policy atau grant kepada `anon`.
- Tidak mengubah aturan atau data aduan; migrasi TPS hanya menambah tabel, relasi nullable, kebijakan RLS, dan indeks yang telah didefinisikan.

## Pendekatan
- Dipilih: update URL melalui router saat nilai filter berubah, perbaiki origin di komponen tombol WhatsApp bersama, dan terapkan migrasi TPS yang sudah ada dengan akses hanya untuk `authenticated`. Ini menjaga query dan paginasi server tetap benar serta memperbaiki 404 pada sumbernya tanpa memberi akses tabel ke publik.
- Filter sisi klien pada baris yang sedang dimuat tidak dipilih karena hasilnya tidak konsisten dengan paginasi dan total aduan.
- Menyembunyikan error TPS atau menghilangkan filter lokasi tidak dipilih karena hanya menutupi penyebab dan tidak memenuhi kebutuhan.

## Verifikasi
Jalankan lint/build frontend, uji logika filter dan konsistensi URL awal, lalu pastikan tabel TPS tersedia dan pembacaan opsi TPS berhasil setelah migrasi.
