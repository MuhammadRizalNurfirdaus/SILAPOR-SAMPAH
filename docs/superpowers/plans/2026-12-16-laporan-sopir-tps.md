# Laporan Operasional Sopir dan TPS — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hubungkan input laporan dengan sopir/armada/TPS/bukti Valid dan hasilkan rekap bulanan per sopir yang lengkap.
**Architecture:** Gunakan relasi profil–jadwal–bukti–perjalanan yang ada. Pertahankan transaksi batch dan retry; tambahkan identitas sopir dan snapshot kru pada laporan, lalu validasi hubungan bukti di PostgreSQL. Form memilih bukti pada hari WIB yang dipilih; jalur Excel `supir` menggabungkan laporan, bukti Valid yang belum dicatat, dan penugasan tanpa bukti secara jelas.
**Tech Stack:** Next.js 16.4.6, React 19.3, Supabase PostgreSQL 17, ExcelJS yang sudah terpasang, Node test runner.
**Spec:** `docs/superpowers/specs/2026-12-16-laporan-sopir-tps-design.md`

## Global Constraints

- UI Indonesia, waktu WIB, responsif 320–1920 px; tanpa dependency baru.
- Hanya foto Valid yang sesuai sopir, armada aktual, dan TPS persis dapat dilampirkan; tidak otomatis memvalidasi foto.
- Semua sopir atau satu sopir memiliki rincian penugasan dan realisasinya; tanpa bukti berlabel jelas, tanpa tanggal/biaya rekaan.
- Biaya BBM satu input dicatat sekali; retry tidak menduplikasi laporan.
- Data lama tidak dihapus, RLS/guard tetap, migrasi hanya lokal dan melalui file buatan CLI.
- Kerjakan di checkout yang sudah dipilih pengguna; jangan commit/push/deploy tanpa permintaan.

## Review Focus

- Sopir senama dan nama TPS berawalan sama tidak boleh tercampur; uji profil eksplisit dan nama persis.
- Bukti di batas hari/bulan WIB dan beberapa armada harus memakai waktu/armada sebenarnya; uji bulan kabisat dan 23:59 WIB.
- Foto Menunggu/Tidak Valid atau manipulasi ID dari browser ditolak tanpa efek parsial; uji action dan SQL.
- Lebih dari 60/1000 bukti serta kegagalan halaman kedua tidak menghasilkan rekap terpotong; uji pagination dan batas 10.000.
- Bukti sudah dilaporkan dan retry paralel tidak menggandakan BBM; uji transaksi database dan workbook.

### Task 1: Data dan pilihan form yang saling sesuai

**Files:** `frontend/src/lib/kabid/laporan.ts` (baru), `frontend/src/app/kabid/laporan/{page.tsx,InputLaporanOperasional.tsx,InputLaporanOperasional.test.mts,page.test.mts}`; `frontend/package.json` untuk tes baru.
**Interfaces:** helper bersama menormalisasi nama lokasi secara persis dan mencocokkan penugasan melalui profil (fallback nama unik hanya jadwal tanpa relasi). Props jadwal membawa hari/tahun/kru; bukti membawa TPS, waktu, armada, serta status pelaporan. Tanggal WIB memfilter bukti, mengganti konteks mengosongkan foto yang tidak cocok.

- [x] Tambah tes gagal: foto hanya Valid/hari WIB/sopir/armada/TPS tepat, pilihan foto mengubah konteks TPS, armada terbatas, kru tepat, ganti sopir/armada/tanggal mengosongkan foto; sumber >60 dipaginasi dan gagal baca tidak diam-diam kosong.
- [x] Jalankan tes terkait; Expected: kasus baru FAIL.
- [x] Implementasikan helper dan query/props minimal; gunakan pagination stabil 1000 baris dengan batas jelas 10.000 untuk data form. Pemilihan Semua Lokasi mengirim satu item per bukti Valid yang sesuai, BBM di item pertama, dan blokir simpan jika tidak ada bukti.
- [x] Jalankan tes form/page dan lint file berubah; Expected: PASS.

### Task 2: Penyimpanan konsisten dan identitas riwayat

**Files:** satu migrasi CLI baru, `supabase/tests/laporan_sopir_tps.sql`, `supabase/tests/laporan_kabid_atomic.sql`, `frontend/src/app/kabid/{actions.ts,actions.test.mts,actions-test-support.mts}`, `frontend/src/types/database.types.ts`.
**Interfaces:** `simpan_laporan_operasional_batch(jsonb)` mempertahankan nama dan jumlah kembali. Input membawa `sopir_id`; laporan menyimpan `sopir_id` nullable untuk data lama dan `pengangkut` snapshot. Untuk bukti baru wajib Valid, lokasi/armada/sopir cocok; timestamp berasal dari bukti. Retry ID sama tetap idempoten; bukti yang sudah dicatat pada ID lain ditolak.

- [x] Tes gagal untuk mismatch sopir/armada/TPS, status belum Valid, tanggal aktual bukti, snapshot kru, bukti ganda dan rollback; sesuaikan tes lama yang mengharapkan auto-validasi.
- [x] Jalankan tes action/SQL sebelum implementasi; Expected: FAIL pada kasus baru.
- [x] Buat file lewat CLI, implementasikan migrasi/backfill hanya identitas pasti dan fungsi/trigger invoker dengan search_path kosong; pertahankan RLS dan nama RPC. Tambahkan input ID di action serta regenerate tipe lokal.
- [x] Terapkan hanya DB uji lokal; tes baru dan regresi laporan/validasi, termasuk retry paralel; Expected: PASS, status foto tetap.

### Task 3: Excel bulanan semua/satu sopir

**Files:** `frontend/src/app/kabid/laporan/{FormLaporan.tsx,FormLaporan.test.mts}`, `frontend/src/app/api/laporan/{route.ts,route.test.mts}`, helper Task 1.
**Interfaces:** Form memanggil `jenis=supir` dan batas bulan WIB; rentang manual tetap tersedia. Jalur jenis lain dipertahankan. Workbook memiliki Ringkasan Per Sopir + rincian sopir, kolom tanggal aktual/TPS/foto/armada/kru/BBM/status, jadwal tanpa foto berlabel `Belum ada bukti terverifikasi`. Identitas eksplisit diprioritaskan; fallback data lama hanya nama unik.

- [x] Tambah tes gagal untuk bulan 28/29/30/31 hari, filter satu/semua sopir, penugasan belum terbukti, foto hanya Valid dan lokasi tepat, snapshot kru, rumus total BBM tanpa penggandaan, gambar tertanam, data >1000 serta batas gabungan.
- [x] Jalankan tes form/route; Expected: kasus baru FAIL.
- [x] Lengkapi jalur `supir`, gunakan semua halaman dan tahun yang sesuai; kelompokkan urutan tanggal/TPS dengan header/filter/freeze, lebar kolom serta format Rupiah rapi. Gunakan SUM dengan cached result untuk total di workbook.
- [x] Jalankan tes form/route; Expected: PASS dan workbook dapat dibaca kembali.

### Task 4: Verifikasi menyeluruh

- [x] `npm test`, lint file berubah, `npm run build`, dua/lebih tes SQL lokal; Expected: semua tes dan build lulus. Laporkan error lama lint global bila masih ada.
- [x] Browser dengan fixture lokal: dua sopir, dua armada/TPS bernama mirip, bukti Valid/tidak Valid, input/simpan/riwayat, ekspor satu/semua sopir, layar 320/768/1280/1920; Expected: data tepat dan tidak overflow.
- [x] Periksa workbook contoh: gambar, tanggal, kru, rumus/total, label tanpa bukti. Review independen sekali pada seluruh diff; perbaiki temuan penting dan ulangi pemeriksaan terkait.
- [x] Perbarui checklist/hasil dan hentikan server uji awal. Pratinjau lokal dihidupkan kembali untuk meninjau permintaan screenshot terakhir; perubahan remote/deployment di luar cakupan.

## Hasil akhir — 16 Desember 2026

- `npm test`: **572/572 lulus**; `tsc --noEmit`, lint sepuluh file kode/tes yang berubah, `npm run build`, dan `git diff --check` lulus. Penyesuaian tipe fixture terakhir juga lulus 21 tes form dan build.
- PostgreSQL lokal `127.0.0.1:54332`: `laporan_sopir_tps.sql`, `laporan_kabid_atomic.sql`, dan `bukti_validasi_satu_arah.sql` lulus. Dua belas tabel publik memakai RLS; tidak ada policy untuk `anon`/`public`. Trigger baru memakai invoker dan search_path kosong.
- Review independen satu kali menemukan tiga masalah penting. Tes reproduksi menunjukkan BBM awal bulan hilang, nama lokasi bukti historis tertukar, dan ID TPS lama tertinggal pada perubahan jadwal. Ketiganya diperbaiki dan tes terkait lulus; tidak ada temuan minor yang ditunda.
- Identitas TPS diselaraskan oleh migrasi `20261216133852_jadwal_identitas_tps_konsisten.sql`, mencakup tambah/ubah jadwal dari form Admin maupun impor. Lokasi tanpa master mengosongkan relasi lama; nama ambigu tidak ditebak. Migrasi diterapkan hanya ke database uji lokal.
- Browser Chromium dengan dua sopir dan dua armada: TPS A hanya menampilkan foto A, TPS AB tetap terpisah, foto Menunggu tidak muncul, pergantian sopir membatasi armada. Penyimpanan dua TPS menghasilkan dua baris dengan BBM Rp250.000 + Rp0 dan snapshot kru yang tepat.
- Tidak ada overflow halaman pada 320×640, 360×800, 390×844, 412×915, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080, dan 844×390. Login baru Kabid maupun kunjungan `/login` dengan sesi aktif membuka `/kabid/jadwal`.
- Unduhan browser `satu-sopir.xlsx` dan `semua-sopir.xlsx` diperiksa kembali: cakupan sopir sesuai, gambar tertanam, tanggal WIB/kru tepat, TPS belum terbukti tanpa tanggal/BBM rekaan, total Rp250.000. Kelima rumus pada contoh semua sopir dihitung ulang dengan LibreOffice, **0 error**.
- Dokumen `Pembaruan_Bab_IV_4.4.3_sd_4.4.6_SILAPOR_SAMPAH.docx` diperbarui pada skenario terkait, activity, class, dan sequence; 17 tabel dan 46 gambar dipertahankan. Font, styles, numbering, tema, dan margin tetap. Validasi OOXML lulus dan render A4 63 halaman diperiksa; **17 activity masing-masing utuh pada halaman 18–34**, bersama judul, caption, dan penjelasan.
- Permintaan terakhir: hapus tabel "Jadwal Armada Tahun 2026" di bawah ekspor pada `/kabid/laporan`. Blok tampilan dan impor yang tidak dipakai dihapus; data penugasan tetap dipakai form dan ekspor. Browser memastikan halaman berakhir pada Petunjuk ekspor tanpa tabel tersebut dan tanpa overflow pada 320/768/1280/1920 px. Suite **572/572**, lint halaman, dan build produksi lulus setelah penghapusan.
- Batas verifikasi: lint penuh tetap memiliki tiga error lama `react-hooks/refs` di `MapLibreCanvas.tsx` dan 1118 warning. Tidak diuji pada HP fisik/Microsoft Word asli; tata letak diverifikasi melalui LibreOffice/PDF. Sesi agen tidak menjalankan push, deployment, atau perubahan database produksi. Commit `3b9c3d8` dan `72f972b` muncul dari aktivitas di luar sesi; isi hasil akhir telah diperiksa.
