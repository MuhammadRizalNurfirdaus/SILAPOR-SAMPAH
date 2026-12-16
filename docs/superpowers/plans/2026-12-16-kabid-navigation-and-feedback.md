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

- [x] Tulis tes KabidNav yang memeriksa urutan label serta href pada navigasi desktop dan drawer mobile.
- [x] Jalankan tes baru dan pastikan gagal karena urutan saat ini berbeda (sesi awal).
- [x] Ubah styling navbar publik: bilah hijau tua, brand/link kontras tinggi, state aktif jelas, login terlihat sebagai aksi sekunder; pertahankan drawer mobile putih, semua label, href, target sentuh ≥44 px, dan indikator fokus.
- [x] Urutkan ulang `navItems` Kabid tanpa mengganti label atau href.
- [x] Jalankan tes komponen dan `npm run lint -- src/components/layout/Navbar.tsx src/components/layout/KabidNav.tsx` dari `frontend/`; hasil harus lulus.
- [x] Verifikasi navbar publik di browser pada lebar 320, 1024, dan 1280 px, termasuk keyboard focus, route aktif, semua link publik; urutan Kabid diverifikasi oleh tes komponen.

### Task 2: Penanda Kedaluwarsa pada Daftar Aduan Kabid

**Files:**
- Create: `frontend/src/lib/kabid/aduan-expiry.ts`
- Modify: `frontend/src/app/kabid/aduan/page.tsx`
- Test: `frontend/src/app/kabid/aduan/page.test.mts`
- Modify: `frontend/package.json` hanya bila test dibuat sebagai file terpisah

**Interfaces:**
- Produces: `isAduanExpired(status: string, createdAt: string, now?: number): boolean`; `now` bernilai epoch milliseconds dan default ke waktu saat ini.
- Consumes: `created_at` dan `status` dari item daftar aduan; tidak mengubah query status atau row database.

- [x] Tambahkan tes batas waktu: umur tepat 7 hari bernilai false; umur lebih dari 7 hari bernilai true hanya untuk status `baru`/`diproses`; status `selesai`/`ditolak` dan tanggal tidak valid bernilai false.
- [x] Jalankan tes expiry dan verifikasi gagal karena helper belum tersedia (sesi awal).
- [x] Implementasikan helper dengan ambang `7 * 24 * 60 * 60 * 1000` dan waktu `now` yang dapat diinjeksi.
- [x] Tampilkan badge `Kedaluwarsa` pada baris desktop dan kartu mobile hanya ketika helper bernilai true; pertahankan badge status bisnis terpisah.
- [x] Tambahkan uji render daftar untuk memastikan label ada pada aduan terbuka yang lewat tujuh hari dan tidak ada pada aduan selesai.
- [x] Jalankan `npm test` dari `frontend/`; hasil harus lulus dan mencakup tes baru.

### Task 3: Skeleton saat konten segmen Kabid dimuat

**Files:**
- Create: `frontend/src/app/kabid/loading.tsx`
- Test: `frontend/src/app/kabid/loading.test.mts`
- Modify: `frontend/package.json` hanya bila test baru perlu didaftarkan

**Interfaces:**
- Produces: fallback segment Kabid berbentuk komponen tanpa props, menampilkan skeleton judul, filter, dan daftar/kartu.
- Konsumsi route: semua halaman di bawah `/kabid`; layout bersama, autentikasi, dan navbar tetap dimiliki layout saat ini.

- [x] Tulis tes render untuk status pemuatan yang dapat diakses (`role="status"`/teks pembaca layar), `aria-busy="true"`, serta placeholder judul, filter, dan item.
- [x] Jalankan tes baru dan pastikan gagal karena `loading.tsx` belum tersedia.
- [x] Implementasikan skeleton Tailwind netral yang meniru susunan konten Kabid di mobile dan desktop, tidak menambah teks atau data bisnis, dan menghormati `prefers-reduced-motion`.
- [x] Jalankan tes skeleton dan `npm run lint -- src/app/kabid/loading.tsx` dari `frontend/`; hasil harus lulus.
- [x] Verifikasi melalui navigasi browser antar-route Kabid bahwa fallback tampil selama konten menunggu dan navbar bersama tidak hilang.

### Task 4: Kunci keputusan validasi bukti satu arah

**Files:**
- Create: satu migrasi `supabase/migrations/<nama-yang-dihasilkan-cli>.sql`
- Create: `supabase/tests/bukti_validasi_satu_arah.sql`
- Modify: `frontend/src/app/kabid/actions.ts`
- Reuse: `frontend/src/app/kabid/actions-test-support.mts` (fixture sudah mendukung filter status; tidak perlu diubah)
- Modify: `frontend/src/app/kabid/actions.test.mts`
- Modify: `frontend/src/app/kabid/galeri/GaleriClient.tsx`
- Modify: `frontend/src/app/kabid/galeri/GaleriClient.test.mts`
- Modify: `supabase/tests/laporan_kabid_atomic.sql` (replace the prior expectation that a Valid proof can later be changed to Tidak Valid)

**Interfaces:**
- `validasiBuktiAction` hanya meng-update row yang `id`-nya cocok dan `status_validasi = 'menunggu'`; row final/tidak ditemukan mengembalikan kegagalan yang jelas.
- Trigger PostgreSQL mengizinkan `menunggu → valid|tidak_valid`, tetapi menolak perubahan dari status final ke status final lainnya. Perubahan kolom lain pada row final tidak diblokir.
- `GaleriClient` tetap menerima dan menampilkan `BuktiItem`; kontrol perubahan status hanya tersedia ketika `status_validasi === 'menunggu'`.

- [x] Perbarui tes action untuk membuktikan `menunggu → valid/tidak_valid` sukses, row final lama gagal tanpa perubahan data, serta filter UPDATE bersyarat memakai `status_validasi=menunggu`.
- [x] Jalankan tes action dan pastikan kasus status final gagal sesuai dugaan sebelum perubahan.
- [x] Buat migrasi melalui `supabase migration new bukti_validasi_satu_arah` (gunakan nama/path yang benar-benar dicetak CLI); tambahkan `BEFORE UPDATE` trigger yang menolak pembalikan status final.
- [x] Tambahkan tes SQL rollback-only untuk transisi menunggu→valid, menunggu→tidak_valid, valid→tidak_valid ditolak, tidak_valid→valid ditolak, status final tanpa perubahan dibiarkan, dan update metadata laporan yang tetap tidak membalik status.
- [x] Ubah tes lama `laporan_kabid_atomic.sql` yang masih mengharapkan perubahan `valid → tidak_valid`; kini UPDATE harus ditolak dan status tetap `valid` pada retry.
- [x] Ubah action agar UPDATE atomik bersyarat pada `status_validasi = 'menunggu'`; kegagalan/no-row tidak menjalankan revalidate.
- [x] Tambahkan tes komponen: setelah action sukses, badge item terbarui, dialog tertutup, dan galeri/filter tetap; untuk status final tombol/input tidak dapat mengubah status; saat action gagal dialog tetap terbuka.
- [x] Implementasikan UI satu kali: tombol Valid/Tidak Valid hanya saat Menunggu; foto berstatus final tetap dapat dilihat tetapi kontrol perubahan diganti keterangan bahwa validasi final tidak bisa diubah. Pada sukses tutup dialog dan `router.refresh()` tetap di route/filter sekarang.
- [x] Jalankan tes `actions.test.mts` dan `GaleriClient.test.mts`; keduanya harus lulus.
- [x] Terapkan migrasi hanya pada Supabase lokal, jalankan tes SQL melalui `psql` sesuai pola `supabase/tests/laporan_kabid_atomic.sql`, lalu jalankan `npm test`, lint, dan build frontend (batas hasil lint penuh dicatat di bawah).

## Catatan lingkungan

Implementasi dan verifikasi lokal selesai pada 16 Desember 2026. CLI sementara `npx --yes supabase@v2.stable` (2.122.1) menghasilkan `supabase/migrations/20261216112844_bukti_validasi_satu_arah.sql`. Migrasi hanya diterapkan ke database uji Supabase PostgreSQL 17.11 lokal terpisah (`silapor-final-checks`, port 54332).

- `npm test`: **536 lulus, 0 gagal**; `npm run build`: berhasil, termasuk TypeScript. Lint semua file yang diubah lulus. Lint seluruh frontend masih gagal pada **3 error lama** penulisan ref saat render di `src/components/map/MapLibreCanvas.tsx`; warning lama juga ada pada worker MapLibre hasil generasi dan beberapa file lain.
- Dua tes SQL rollback-only lulus: `bukti_validasi_satu_arah.sql` dan `laporan_kabid_atomic.sql`. Dua koneksi PostgreSQL bersamaan juga diuji: keputusan kedua benar-benar menunggu row lock, kemudian UPDATE bersyarat memengaruhi nol baris atau UPDATE langsung ditolak dengan `23514`.
- Browser memakai akun/fixture lokal: Valid/Tidak Valid menutup dialog dan mempertahankan URL/filter; kegagalan jaringan mempertahankan dialog/catatan; foto final tetap dapat dibuka tanpa kontrol perubahan. Skeleton terlihat saat query ditunda, navbar tetap terlihat, dan animasi menjadi `none` pada reduced motion.
- Aduan dan galeri lolos tanpa overflow pada 320/360/390/412/768/1024/1280/1440/1920 px serta landscape 844×390. Badge hanya terlihat pada fixture aduan terbuka berumur delapan hari. Navbar publik, tautan aktif, target sentuh 44 px, fokus keyboard, dan drawer mobile diperiksa.
- Review independen: tidak ada temuan Critical/Important/Minor. Advisors lokal: satu warning lama multiple permissive policies pada `tps`; tidak ada finding untuk trigger baru.

Keputusan pelaksanaan: tetap di checkout `main` sesuai persetujuan sesi awal; gunakan satu UPDATE bersyarat tanpa SELECT pendahuluan (permintaan PATCH tetap terkirim untuk row final, tetapi tidak mengubah data). Replay historis mentah terhalang `jadwal_sesi_1_wajib` pada migrasi `20261210063140`; hanya fixture jadwal di database uji dinormalisasi sebelum backfill, tanpa mengubah migrasi historis. Jika asumsi fixture itu tidak berlaku, keberhasilan replay data historis perlu diperiksa terpisah. Pembaruan metadata bukti final tetap diizinkan; penguatan status awal pada INSERT berada di luar perubahan ini.

Saat pemeriksaan penutup, checkout menerima commit implementasi `7e07ccb` dan merge `0c62d5b` dari aktivitas di luar sesi agen. Merge mengubah susunan petunjuk/jumlah foto galeri; hasil gabungan diperiksa dan tes/build dijalankan ulang. Perubahan penutup pada dokumen ini belum di-commit. Sesi agen tidak menjalankan commit, push, deployment, atau migrasi ke project remote; status produksi dan perangkat fisik belum diperiksa.
