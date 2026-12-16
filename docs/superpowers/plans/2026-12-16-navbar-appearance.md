# Navbar Publik: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Segarkan tampilan navbar publik tanpa mengubah label, href, atau perilaku navigasi.

**Architecture:** Pertahankan `Navbar` dan alur desktop/drawer yang ada. Ubah styling Tailwind pada komponen tersebut saja, memakai identitas hijau DLH dan hierarki visual yang lebih rapi.

**Tech Stack:** Next.js 16.4.6, React 19.3.0, Tailwind CSS 4.3.3.

**Spec:** `docs/superpowers/specs/2026-12-16-navbar-appearance-design.md`

## Global Constraints

- Lingkup hanya `frontend/src/components/layout/Navbar.tsx`.
- UI tetap Bahasa Indonesia; seluruh label dan href navigasi dipertahankan.
- Semua layar responsif 320–1920 px, tanpa scroll horizontal.
- Target sentuh ≥ 44 px; fokus keyboard tetap terlihat.
- Jangan mengubah konten halaman, header DLH, autentikasi, atau aturan perjalanan.

## Review Focus

- Lebar 320 px: brand dan tombol menu tidak menyebabkan scroll horizontal; cek viewport 320 px.
- Lebar 1024 px: pergantian drawer ke navigasi desktop tidak menutupi konten; cek viewport 1024 px.
- Desktop 1280 px: lima tautan publik tetap terbaca dan tidak bertumpuk; cek viewport 1280 px.
- Keyboard: tombol menu dan tautan tetap dapat difokuskan dengan indikator fokus; cek navigasi Tab.
- Navigasi aktif: tautan route saat ini tetap memiliki `aria-current="page"`; cek rute publik non-beranda.

---

### Task 1: Penyegaran visual navbar publik

**Files:**
- Modify: `frontend/src/components/layout/Navbar.tsx`

**Interfaces:**
- Consumes: `role`, `user`, `className`, `usePathname`, dan tautan yang telah ada.
- Produces: tampilan navbar yang diperbarui dengan label, href, aksesibilitas, dan interaksi yang sama.

- [ ] Perbarui styling navbar desktop dan drawer mobile pada `Navbar.tsx`; pertahankan daftar tautan, urutannya, `aria-current`, ukuran target sentuh, focus-visible, serta mekanisme buka/tutup drawer.
- [ ] Jalankan `npm run lint -- src/components/layout/Navbar.tsx` dari `frontend/`; hasil harus tanpa error.
- [ ] Jalankan `npm run build` dari `frontend/`; hasil harus berhasil.
- [ ] Periksa hasil render pada lebar 320, 1024, dan 1280 px; pastikan tidak ada scroll horizontal, menu tidak bertumpuk, dan navbar tetap dapat digunakan dengan keyboard.
