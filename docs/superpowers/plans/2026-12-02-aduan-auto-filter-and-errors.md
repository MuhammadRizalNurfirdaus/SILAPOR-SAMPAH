# Daftar Aduan Auto-Filter and Errors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Filter TPS, status, dan rentang tanggal langsung memperbarui daftar aduan; error fetch TPS dan hydration pada tombol WhatsApp hilang.

**Architecture:** Pertahankan query dan paginasi di Server Component. Client filter membentuk URL yang konsisten dari nilai terbaru dan menavigasi segera saat kontrol berubah. Tombol WhatsApp memakai origin tetap pada render awal lalu menggantinya dengan origin browser setelah hydration. Terapkan migrasi TPS yang sudah ada di proyek Supabase.

**Tech Stack:** Next.js 16.4.6 App Router, React 19.3.0, TypeScript, Supabase JS, dan test runner Node bawaan.

**Spec:** `docs/superpowers/specs/2026-12-02-aduan-auto-filter-and-errors-design.md`

## Global Constraints
- UI berbahasa Indonesia dan responsif pada lebar 320–1920 px.
- Pertahankan filter server-side, ukuran halaman 15, parameter URL, dan tombol Reset.
- Tabel public memakai RLS; `anon` tidak memiliki policy atau grant untuk tabel TPS.
- Jangan mengubah atau menghapus perubahan lokal pengguna yang sudah ada.

## Review Focus
- Memilih satu filter mempertahankan filter lain — uji pembentukan URL dengan seluruh nilai terisi.
- Nilai default/kosong menghapus parameter terkait dan kembali ke page 1 — uji pembentukan URL.
- Mengganti rentang tanggal mengirim rentang yang tersedia saat itu juga — uji navigasi filter di halaman.
- Memilih Semua TPS menghapus `tpsId` tanpa menghapus status/tanggal — uji pembentukan URL dan navigasi.
- Policy database menolak akses anon namun mengizinkan Kabid/Admin membaca TPS aktif — verifikasi RLS dan request REST setelah migrasi.
- Render awal WhatsApp konsisten di server dan browser sebelum efek berjalan — periksa halaman terautentikasi tanpa pesan hydration.

---

### Task 1: Terapkan migrasi TPS

**Files:**
- Modify: `supabase/migrations/20261116061307_tps_dan_batas_aduan.sql`

**Interfaces:**
- Sediakan `public.tps` dengan RLS serta kolom `public.aduan.tps_id` seperti yang telah didefinisikan migrasi.
- Baca TPS aktif hanya untuk role `authenticated`; tidak ada policy/grant untuk `anon`.

- [ ] Ubah policy `tps_select_aktif` menjadi `to authenticated` dan hapus grant `select` kepada `anon`; pertahankan RLS serta policy staff yang ada.
- [ ] Terapkan migrasi yang sudah diperbarui ke proyek Supabase `wymulanaxgbbccbcbjnn` melalui migration tool.
- [ ] Verifikasi `public.tps` muncul dengan RLS aktif melalui `supabase_list_tables`; verifikasi endpoint `/rest/v1/tps` tidak lagi 404 untuk sesi Kabid/Admin.

### Task 2: URL filter aduan dan navigasi otomatis

**Files:**
- Create: `frontend/src/app/kabid/aduan/filter-url.ts`
- Test: `frontend/src/app/kabid/aduan/filter-url.test.mts`
- Modify: `frontend/src/app/kabid/aduan/AduanFilterBar.tsx`

**Interfaces:**
- Produce `buildAduanFilterUrl({ status, from, to, tpsId }: { status: string; from: string; to: string; tpsId: string }): string`.

- [ ] Tambahkan test untuk filter lengkap dan nilai default/kosong; pastikan semua parameter aktif dipertahankan dan `page=1`.
- [ ] Jalankan `node --conditions=react-server --test src/app/kabid/aduan/filter-url.test.mts` dari `frontend/`; pastikan gagal karena helper belum tersedia.
- [ ] Implementasikan helper URL dan jalankan test yang sama sampai lulus.
- [ ] Ubah handler kontrol di `AduanFilterBar` agar memakai nilai terbaru, memanggil `router.push` setiap kontrol berubah, dan menghapus tombol Filter. Pertahankan Reset.
- [ ] Uji di halaman bahwa lokasi, status, tanggal dari, dan tanggal sampai memperbarui hasil tanpa tombol; perubahan memulai paginasi di halaman 1.

### Task 3: Hydration tombol WhatsApp

**Files:**
- Modify: `frontend/src/components/ui/KabariWAButton.tsx`

**Interfaces:**
- Pertahankan props dan pemakaian `KabariWAButton` yang ada; initial origin state `undefined`, lalu isi dengan `window.location.origin` setelah mount.

- [ ] Ubah origin menjadi state client yang bernilai sama saat server render dan render awal browser; gunakan `useEffect` untuk memperbarui origin setelah mount.
- [ ] Buka `/kabid/aduan` dengan sesi Kabid/Admin dan pastikan console tidak lagi menampilkan hydration mismatch serta tautan WhatsApp tetap memakai origin browser setelah hydration.

### Task 4: Verifikasi akhir

**Files:**
- Verify: frontend dan diff perubahan yang dikerjakan.

- [ ] Jalankan `npm test`, `npm run lint`, dan `npm run build` dari `frontend/`.
- [ ] Tinjau `git diff` dan `git status --short`; pastikan hanya perubahan yang dimaksud ditambahkan dan perubahan lokal awal tetap utuh.
