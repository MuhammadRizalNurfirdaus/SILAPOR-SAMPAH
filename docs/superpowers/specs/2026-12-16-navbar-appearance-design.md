# Desain: Penyegaran Tampilan Navbar Publik

## Tujuan dan cakupan
Merapikan tampilan navbar publik SILAPOR SAMPAH tanpa mengubah isi, tautan, atau perilaku navigasinya. Lingkup hanya `frontend/src/components/layout/Navbar.tsx`; header DLH, halaman, dan logika perjalanan tidak diubah.

## Arah desain
Pertahankan identitas hijau DLH dan permukaan terang yang sudah ada. Perjelas hirarki brand, menu, status halaman aktif, dan login melalui penataan serta styling; pertahankan drawer mobile yang sudah mendukung keyboard dan target sentuh besar.

## Pendekatan
1. **Styling pada komponen navbar sekarang (dipilih):** diff kecil, tetap memakai struktur, label, href, dan interaksi yang sudah berfungsi.
2. **Membangun ulang navigasi:** risiko regresi lebih besar dan tidak diperlukan untuk perubahan visual saja.
3. **Mengubah header DLH/halaman lain:** di luar permintaan navbar saja.

## Batasan dan kriteria hasil
- Label dan href semua tautan tetap persis sama.
- Tidak mengubah aturan waktu perjalanan, konten halaman, atau autentikasi.
- Tetap responsif dari 320–1920 px, tanpa scroll horizontal; fokus keyboard dan target sentuh dipertahankan.
- Periksa lint/build yang relevan dan tampilan di viewport mobile serta desktop.

## Keputusan yang menunggu
Persetujuan pengguna atas arah desain ini sebelum implementasi.
