# Validasi Sopir Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Form tambah/ubah Sopir mewajibkan akun, nama, armada dan memvalidasi nomor HP opsional.
**Architecture:** Pindahkan skema sopir yang sudah ada ke modul validasi bersama. Form menggunakan safeParse sebelum memanggil Server Action; server tetap memvalidasi dan memeriksa akses.
**Tech Stack:** Next.js 16.4.6, React 19.3, Zod 4.6.7, Node test, Playwright.
**Spec:** `docs/superpowers/specs/2026-12-10-validasi-sopir-design.md`

## Global Constraints

- UI Bahasa Indonesia, responsif 320–1920 px, tanpa dependensi baru.
- Pertahankan perubahan pengguna yang sudah ada; tidak melakukan perubahan database atau deployment.
- Nomor HP: kosong atau 10–13 digit dengan awalan 08 dan digit ketiga 1–9.

## Review Focus

- Akun/armada kosong, null, tidak dikirim, atau UUID salah: ditolak sebelum penulisan.
- Nomor kosong/spasi: diterima dan menjadi null; nomor non-08, huruf, tanda baca: ditolak.
- Form tambah dan ubah mempertahankan isian ketika gagal; alert dan fokus menunjukkan perbaikan.
- Akses nonadmin dan akun dengan peran salah tetap ditolak server.
- Perubahan lama: GPS tidak mengirim setelah unmount; status tetap dropdown; total mingguan menghitung TPS, hari, dan sesi.

### Task 1: Validasi server

**Files:** `frontend/src/app/admin/actions.test.mts`, `frontend/src/app/admin/actions.ts`, `frontend/src/lib/validation/sopir.ts`.
**Interfaces:** `sopirSchema.parse(input)` menghasilkan payload dengan profile_id/armada_id wajib dan no_hp opsional.

- [ ] Tambah tes tambah/ubah: akun dan armada wajib; no_hp kosong atau valid diterima, format salah ditolak tanpa penulisan.
- [ ] Jalankan tes dan buktikan gagal pada aturan lama.
- [ ] Pindahkan skema ke modul bersama dan terapkan aturan; panggil dari kedua action.
- [ ] Jalankan tes dan pastikan seluruh kasus lulus.

### Task 2: Form Sopir

**Files:** `frontend/src/app/admin/KelolaDataClient.tsx`.
**Interfaces:** Gunakan sopirSchema bersama, Alert yang ada, dan error Input.

- [ ] Buktikan form lama menerima akun/armada kosong dan tidak memberi alert nomor salah.
- [ ] Tampilkan indikator wajib, label HP opsional, alert/pesan field, dan fokus kesalahan; validasi sebelum action.
- [ ] Uji browser tambah/ubah, nomor salah, koreksi, nomor kosong, dan responsif.

### Task 3: Selesaikan verifikasi sesi terdahulu

- [ ] Periksa GPS dengan posisi/izin/kegagalan simulasi dan cleanup.
- [ ] Periksa dropdown status dan total pengangkutan mingguan lewat browser.
- [ ] Jalankan `npm test`, `npm run lint`, `npm run build`, serta `git diff --check`; laporkan hasil aktual dan batas uji perangkat.
