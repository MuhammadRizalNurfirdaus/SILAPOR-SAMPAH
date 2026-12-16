# Navigasi Publik/Kabid dan Indikator Penanganan — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Perbarui tampilan navbar publik, urutan menu Kabid, label aduan terbuka yang lebih dari tujuh hari, skeleton pemuatan halaman Kabid, dan validasi bukti yang hanya bisa diputuskan sekali.

**Architecture:** Pertahankan isi dan perilaku link publik sambil memperbarui styling. Buat penanda kedaluwarsa hanya untuk tampilan; tegakkan keputusan final bukti di server dan PostgreSQL, lalu tutup pratinjau saat berhasil. Gunakan route-segment `loading.tsx` untuk skeleton Kabid tanpa mengubah data atau auth.

**Tech Stack:** Next.js 16.4.6, React 19.3.0, Tailwind CSS 4.3.3, Supabase/PostgreSQL 17, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-16-navbar-appearance-design.md`

## Global Constraints

- UI tetap Bahasa Indonesia dan responsif 320–1920 px tanpa scroll horizontal.
- Tautan publik tetap memakai label, href, dan perilaku yang sekarang.
- Menu Kabid berurutan: Jadwal Armada, Pemantauan, Bukti Pengangkutan, Daftar Aduan, Laporan Operasional.
- Hanya aduan `baru` atau `diproses` yang lebih tua dari 7 hari sejak `created_at` mendapat label `Kedaluwarsa`; tidak ada penghapusan dan tidak ada perubahan status aduan.
- Validasi bukti hanya dapat berubah dari `menunggu` ke `valid` atau `tidak_valid`; status final lama maupun baru tidak dapat dibalik.
- Setelah validasi berhasil, tutup dialog foto dan tetap di menu Bukti Pengangkutan pada route/filter saat ini.
- Batas waktu akhiri perjalanan tidak diubah. Tidak menghapus foto, respons aduan, atau data audit.
- Tidak menambah dependency.

## Review Focus

- Batas kedaluwarsa: tepat 7 hari belum kedaluwarsa; lebih dari 7 hari untuk `baru`/`diproses` kedaluwarsa; status `selesai`/`ditolak` tidak mendapat label — uji pada helper dan render daftar aduan.
- Status validasi final lama (`valid`, `tidak_valid`) tidak dapat dibalik, termasuk lewat UPDATE database langsung — uji server action dan SQL lokal.
- Dua keputusan bersamaan untuk satu foto tidak boleh menghasilkan pembalikan status — uji UPDATE bersyarat dan trigger PostgreSQL.
- Kegagalan action/network tidak menutup dialog atau mengubah status UI — uji komponen galeri.
- Navbar tetap terbaca tanpa overflow pada 320/1024/1280 px dan navigasi Kabid mengikuti urutan yang diminta — uji komponen serta browser.

---

### Task 1: Penyegaran navbar publik dan urutan menu Kabid

**Files:**
- Modify: `frontend/src/components/layout/Navbar.tsx`
- Modify: `frontend/src/components/layout/KabidNav.tsx`
- Test: `frontend/src/components/layout/KabidNav.test.mts` (buat bila belum ada)
- Modify: `frontend/package.json` hanya untuk mendaftarkan test baru bila diperlukan

**Interfaces:**
- Consumes: props `Navbar` dan `KabidNav`, `usePathname`, daftar link yang sudah ada.
- Produces: styling publik baru; urutan link Kabid tepat seperti di Global Constraints. Semua href, active state, auth control, drawer, dan aksesibilitas yang ada tetap.

- [ ] Tulis tes KabidNav yang memeriksa urutan label serta href pada navigasi desktop dan drawer mobile.
- [ ] Jalankan tes baru dan pastikan gagal karena urutan saat ini berbeda.
- [ ] Ubah styling navbar publik: bilah hijau tua, brand/link kontras tinggi, state aktif jelas, login terlihat sebagai aksi sekunder; pertahankan drawer mobile putih, semua label, href, target sentuh ≥44 px, dan indikator fokus.
- [ ] Urutkan ulang `navItems` Kabid tanpa mengganti label atau href.
- [ ] Jalankan tes komponen dan `npm run lint -- src/components/layout/Navbar.tsx src/components/layout/KabidNav.tsx` dari `frontend/`; hasil harus lulus.
- [ ] Verifikasi navbar publik di browser pada lebar 320, 1024, dan 1280 px, termasuk keyboard focus, route aktif, semua link publik; urutan Kabid diverifikasi oleh tes komponen.

### Task 2: Penanda Kedaluwarsa pada Daftar Aduan Kabid

**Files:**
- Create: `frontend/src/lib/kabid/aduan-expiry.ts`
- Modify: `frontend/src/app/kabid/aduan/page.tsx`
- Test: `frontend/src/app/kabid/aduan/page.test.mts`
- Modify: `frontend/package.json` hanya bila test dibuat sebagai file terpisah

**Interfaces:**
- Produces: `isAduanExpired(status: string, createdAt: string, now?: number): boolean`; `now` bernilai epoch milliseconds dan default ke waktu saat ini.
- Consumes: `created_at` dan `status` dari item daftar aduan; tidak mengubah query status atau row database.

- [ ] Tambahkan tes batas waktu: umur tepat 7 hari bernilai false; umur lebih dari 7 hari bernilai true hanya untuk status `baru`/`diproses`; status `selesai`/`ditolak` dan tanggal tidak valid bernilai false.
- [ ] Jalankan tes expiry dan verifikasi gagal karena helper belum tersedia.
- [ ] Implementasikan helper dengan ambang `7 * 24 * 60 * 60 * 1000` dan waktu `now` yang dapat diinjeksi.
- [ ] Tampilkan badge `Kedaluwarsa` pada baris desktop dan kartu mobile hanya ketika helper bernilai true; pertahankan badge status bisnis terpisah.
- [ ] Tambahkan uji render daftar untuk memastikan label ada pada aduan terbuka yang lewat tujuh hari dan tidak ada pada aduan selesai.
- [ ] Jalankan `npm test` dari `frontend/`; hasil harus lulus dan mencakup tes baru.

### Task 3: Skeleton saat konten segmen Kabid dimuat

**Files:**
- Create: `frontend/src/app/kabid/loading.tsx`
- Test: `frontend/src/app/kabid/loading.test.mts`
- Modify: `frontend/package.json` hanya bila test baru perlu didaftarkan

**Interfaces:**
- Produces: fallback segment Kabid berbentuk komponen tanpa props, menampilkan skeleton judul, filter, dan daftar/kartu.
- Konsumsi route: semua halaman di bawah `/kabid`; layout bersama, autentikasi, dan navbar tetap dimiliki layout saat ini.

- [ ] Tulis tes render untuk status pemuatan yang dapat diakses (`role="status"`/teks pembaca layar), `aria-busy="true"`, serta placeholder judul, filter, dan item.
- [ ] Jalankan tes baru dan pastikan gagal karena `loading.tsx` belum tersedia.
- [ ] Implementasikan skeleton Tailwind netral yang meniru susunan konten Kabid di mobile dan desktop, tidak menambah teks atau data bisnis, dan menghormati `prefers-reduced-motion`.
- [ ] Jalankan tes skeleton dan `npm run lint -- src/app/kabid/loading.tsx` dari `frontend/`; hasil harus lulus.
- [ ] Verifikasi melalui navigasi browser antar-route Kabid bahwa fallback tampil selama konten menunggu dan navbar bersama tidak hilang.

### Task 4: Kunci keputusan validasi bukti satu arah

**Files:**
- Create: satu migrasi `supabase/migrations/<nama-yang-dihasilkan-cli>.sql`
- Create: `supabase/tests/bukti_validasi_satu_arah.sql`
- Modify: `frontend/src/app/kabid/actions.ts`
- Modify: `frontend/src/app/kabid/actions-test-support.mts`
- Modify: `frontend/src/app/kabid/actions.test.mts`
- Modify: `frontend/src/app/kabid/galeri/GaleriClient.tsx`
- Modify: `frontend/src/app/kabid/galeri/GaleriClient.test.mts`
- Modify: `supabase/tests/laporan_kabid_atomic.sql` (replace the prior expectation that a Valid proof can later be changed to Tidak Valid)

**Interfaces:**
- `validasiBuktiAction` hanya meng-update row yang `id`-nya cocok dan `status_validasi = 'menunggu'`; row final/tidak ditemukan mengembalikan kegagalan yang jelas.
- Trigger PostgreSQL mengizinkan `menunggu → valid|tidak_valid`, tetapi menolak perubahan dari status final ke status final lainnya. Perubahan kolom lain pada row final tidak diblokir.
- `GaleriClient` tetap menerima dan menampilkan `BuktiItem`; kontrol perubahan status hanya tersedia ketika `status_validasi === 'menunggu'`.

- [ ] Perbarui tes action untuk membuktikan `menunggu → valid/tidak_valid` sukses, row final lama gagal tanpa PATCH, serta filter UPDATE bersyarat memakai `status_validasi=menunggu`.
- [ ] Jalankan tes action dan pastikan kasus status final gagal sesuai dugaan sebelum perubahan.
- [ ] Buat migrasi melalui `supabase migration new bukti_validasi_satu_arah` (gunakan nama/path yang benar-benar dicetak CLI); tambahkan `BEFORE UPDATE` trigger yang menolak pembalikan status final.
- [ ] Tambahkan tes SQL rollback-only untuk transisi menunggu→valid, menunggu→tidak_valid, valid→tidak_valid ditolak, tidak_valid→valid ditolak, status final tanpa perubahan dibiarkan, dan update metadata laporan yang tetap tidak membalik status.
- [ ] Ubah tes lama `laporan_kabid_atomic.sql` yang masih mengharapkan perubahan `valid → tidak_valid`; kini UPDATE harus ditolak dan status tetap `valid` pada retry.
- [ ] Ubah action agar UPDATE atomik bersyarat pada `status_validasi = 'menunggu'`; kegagalan/no-row tidak menjalankan revalidate.
- [ ] Tambahkan tes komponen: setelah action sukses, badge item terbarui, dialog tertutup, dan galeri/filter tetap; untuk status final tombol/input tidak dapat mengubah status; saat action gagal dialog tetap terbuka.
- [ ] Implementasikan UI satu kali: tombol Valid/Tidak Valid hanya saat Menunggu; foto berstatus final tetap dapat dilihat tetapi kontrol perubahan diganti keterangan bahwa validasi final tidak bisa diubah. Pada sukses tutup dialog dan `router.refresh()` tetap di route/filter sekarang.
- [ ] Jalankan tes `actions.test.mts` dan `GaleriClient.test.mts`; keduanya harus lulus.
- [ ] Terapkan migrasi hanya pada Supabase lokal, jalankan tes SQL melalui `psql` sesuai pola `supabase/tests/laporan_kabid_atomic.sql`, lalu jalankan `npm test`, lint, dan build frontend.

## Catatan lingkungan

Pemeriksaan pada 16 Desember 2026 mendapati `supabase` CLI tidak terpasang dan tidak ada container database Supabase lokal yang berjalan. Jangan mengarang nama timestamp/path migrasi atau menerapkan migrasi ke project remote; buat migrasi hanya dengan nama yang dihasilkan CLI dan jalankan tes SQL setelah lingkungan lokal tersedia. Perubahan kode frontend dapat diverifikasi terpisah, tetapi Task 4 belum lengkap tanpa verifikasi PostgreSQL lokal.
