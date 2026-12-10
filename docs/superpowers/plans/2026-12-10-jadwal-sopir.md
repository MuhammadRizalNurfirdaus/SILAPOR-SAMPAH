# Jadwal Sopir Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tampilkan jadwal admin pada akun sopir yang tepat.
**Architecture:** Hubungan akun → master Sopir → Jadwal dengan RLS; satu query jadwal pribadi dipakai dashboard dan perjalanan/bukti. Daftar jadwal dapat dibaca tanpa memulai perjalanan.
**Tech Stack:** Next.js, TypeScript, Supabase/Postgres; komponen UI proyek.
**Spec:** `docs/superpowers/specs/2026-12-10-jadwal-sopir-design.md`

## Global Constraints

- UI Indonesia, WIB, responsif 320–1920 px; tidak menambah dependensi.
- Perubahan skema melalui migrasi; RLS wajib, anon tidak memperoleh policy.
- Jangan menebak penugasan nyata; backfill hanya kecocokan tunggal.
- Tidak mengubah aturan bukti, status perjalanan, atau GPS.

## Review Focus

Nama akun berubah atau sama; akun/master nonaktif; pergantian sopir oleh admin; data lama tanpa tautan; jadwal tetap terlihat saat perjalanan aktif atau gagal dimuat.

### Task 1: Hubungkan penugasan dan batasi akses

**Files:** migrasi baru dan `supabase/tests/jadwal_sopir_pribadi.sql`; `frontend/src/types/database.types.ts`; `frontend/src/app/admin/{actions.ts,KelolaDataClient.tsx}`; `frontend/src/lib/validation/jadwal.ts`.
**Interfaces:** `sopir.profile_id: uuid|null` unik; `jadwal_pengangkutan.sopir_id: uuid|null`. Tambah/ubah jadwal memakai master Sopir yang dipilih admin.

- [ ] Buat tes SQL dua akun bernama sama, penugasan terpisah, rename, nonaktif, dan anon; jalankan sampai gagal dengan sebab benar.
- [ ] Buat migrasi, uji di Postgres sementara, lalu terapkan migrasi yang sama pada proyek aplikasi dan perbarui tipe.
- [ ] Tambahkan pilihan akun pada form Sopir dan simpan ID Sopir pada jadwal; validasi peran/akun unik di server.

### Task 2: Sajikan jadwal pribadi dan selaraskan perjalanan

**Files:** `frontend/src/lib/sopir/{jadwal.ts,bukti.ts,bukti.test.mts}`; `frontend/src/app/sopir/{page.tsx,JadwalSopir.tsx,FormMulaiPerjalanan.tsx,actions.ts}`; halaman perjalanan dan bukti.
**Interfaces:** query `ambilJadwalSopir(supabase, profileId, now)` mengembalikan jadwal tahun WIB untuk akun tersebut; filter armada memakai identitas akun, bukan nama.

- [ ] Uji unit identitas sama/nama berbeda dan identitas berbeda/nama sama, pertahankan deduplikasi TPS serta filter armada.
- [ ] Implementasikan query bersama, daftar jadwal lengkap, pesan kosong/gagal, dan semua caller.
- [ ] Verifikasi browser dengan dua akun terisolasi, form admin, jadwal hari lain, perjalanan aktif, 320–1920 px; jalankan unit, SQL, lint, build, serta review.

Eksekusi langsung sesuai permintaan pengguna; tidak melakukan commit/push. Catatan verifikasi disimpan di `/tmp/opencode/jadwal-sopir-progress.md`.
