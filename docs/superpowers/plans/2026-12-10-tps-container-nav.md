# Container TPS dan navigasi Sopir Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Simpan pilihan Container opsional dan sediakan navigasi Jadwal/Mulai Perjalanan.
**Architecture:** Boolean TPS divalidasi server dan disimpan pada tabel yang sudah ada. Navigasi memakai tautan ke bagian dashboard tanpa route atau alur perjalanan baru.
**Tech Stack:** Next.js, TypeScript, Supabase Postgres, komponen UI proyek.
**Spec:** `docs/superpowers/specs/2026-12-10-tps-container-nav-design.md`

## Global Constraints

UI Indonesia; responsif 320–1920 px; target sentuh minimal 44 px. Tanpa dependensi aplikasi baru. Skema hanya melalui migrasi; RLS dan data lain dipertahankan.

## Review Focus

- TPS lama dan payload tanpa is_container menerima default false.
- Mencentang, menyimpan, membuka ulang, dan membatalkan centang mempertahankan pilihan yang benar.
- Nilai string/null tidak diterima sebagai boolean pada server.
- Tujuan anchor tersedia untuk perjalanan aktif, tanpa jadwal, dan error jadwal.
- Nav dan checkbox dapat dipakai keyboard tanpa scroll horizontal pada HP.

### Task 1: Container TPS

**Files:** `frontend/src/lib/validation/tps.ts`, `tps.test.mts`; `frontend/src/app/admin/actions.ts`, `KelolaDataClient.tsx`, `tps/KelolaTpsClient.tsx`; `frontend/src/types/database.types.ts`; migrasi dan `supabase/tests/tps_container.sql`.
**Interfaces:** `is_container: boolean` pada data TPS; opsional pada insert dan default false bila payload tidak mengirim.

- [x] Tambah tes default false, true/false round-trip, penolakan string/null; jalankan dan amati gagal sebelum implementasi.
- [x] Buat migrasi penambahan kolom boolean NOT NULL DEFAULT false dan uji transaksi untuk default, ubah true→false, NULL, RLS/anon.
- [x] Tambahkan validasi, tipe, pemetaan insert/update, checkbox tambah/ubah, serta Jenis TPS pada tabel/kartu untuk kedua client TPS.
- [x] Terapkan migrasi yang sudah ditinjau pada project yang ditetapkan, jalankan uji rollback dan verifikasi default/RLS.
- [x] Jalankan tes dan uji browser checkbox opsional, pilihan tersimpan pada payload, tampilan desktop/mobile.

### Task 2: Navigasi Sopir

**Files:** `frontend/src/components/layout/SopirNav.tsx`; `frontend/src/app/sopir/layout.tsx`, `page.tsx`.
**Interfaces:** `/sopir#jadwal`, `/sopir#mulai-perjalanan`; tidak mengubah action perjalanan.

- [x] Buktikan nav Jadwal/Mulai Perjalanan belum tersedia pada desktop lewat browser fixture.
- [x] Tambahkan kedua tautan; tampilkan nav pada header desktop dan bawah mobile, beri anchor pada kedua bagian dashboard.
- [x] Uji keyboard, href/tujuan anchor, dan responsif 320–1920 px; hapus fixture sebelum build. Navigasi terautentikasi tidak diuji karena fixture lokal memakai route berbeda.
- [x] Jalankan npm test (58/58), lint lewat Node (0 error, 6 warning lama), build produksi (lulus), dan git diff --check khusus file task (lulus); tinjauan independen tanpa temuan. Pemeriksaan diff seluruh repo masih menemukan whitespace pada perubahan halaman publik di luar task.

Eksekusi di workspace yang sedang digunakan untuk mempertahankan pekerjaan pengguna yang belum di-commit. Tidak ada langkah commit/push pada tugas ini.
