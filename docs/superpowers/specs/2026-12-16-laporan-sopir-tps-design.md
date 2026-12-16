# Rancangan laporan operasional berdasarkan penugasan sopir

Status: disetujui untuk implementasi melalui instruksi pengguna “lakukan semuanya”. Pilihan A dipakai untuk TPS tanpa bukti Valid.

## Tujuan dan cakupan

Kabid perlu mencatat dan mengunduh laporan dengan sopir, armada, TPS, foto, tanggal pengangkutan, personel, dan BBM yang saling sesuai. Perubahan mencakup form laporan operasional, validasi penyimpanan, riwayat terkait, serta ekspor Excel bulanan untuk semua sopir atau satu sopir. Tampilan lain dan keputusan final validasi foto mengikuti aturan yang sudah ada.

## Kondisi saat ini

- Form sudah memilih sopir berdasarkan ID profil, tetapi daftar armada masih menampilkan semua unit dan lokasi dapat berasal dari riwayat lama.
- Daftar foto memasukkan status `menunggu`, hanya mengambil 60 foto terbaru untuk seluruh sopir, dan pencocokan lokasi dapat memakai substring keterangan. Akibatnya TPS dengan nama mirip dapat tercampur.
- Laporan menyimpan `personil` sebagai teks dan foto melalui `bukti_id`; tanggal serta armada saat ini dibagikan pada seluruh item satu batch.
- Ekspor menyediakan jalur per sopir dengan gambar tertanam, tetapi form memanggil `jenis=semua`, yang juga memasukkan aduan dan perjalanan. Jadwal pada jalur tersebut belum mengikuti filter sopir.

## Pendekatan

1. **Pakai relasi yang sudah tersedia, lalu lengkapi bagian yang diperlukan (direkomendasikan):** penugasan melalui profil sopir pada jadwal, identitas bukti, perjalanan/armada, dan TPS menentukan pilihan serta validasi. Gunakan jalur ekspor per sopir untuk rekap bulanan. Ini mempertahankan alur aplikasi dan gambar dalam Excel.
2. **Hanya menyaring tampilan:** perubahan lebih kecil, tetapi penyimpanan masih bisa menerima pasangan foto/lokasi/armada yang tidak cocok dan laporan bulanan masih berisiko tidak lengkap. Tidak memenuhi kebutuhan.
3. **Membangun modul laporan terpisah:** menambah alur dan penyimpanan ganda untuk data yang sudah ada. Tidak diperlukan untuk cakupan ini.

Pemilihan teknis agen: gunakan pendekatan pertama; perubahan skema hanya bila diperlukan untuk menjaga identitas sopir atau konsistensi laporan, melalui migrasi yang dibuat CLI dan diuji lokal.

## Perilaku yang dituju

### FR-1 — Pilihan mengikuti sopir dan penugasannya

- Memilih sopir memperbarui armada, daftar TPS, personel penugasan, dan foto yang tersedia untuk sopir tersebut.
- Nama sopir yang sama dibedakan berdasarkan ID; mengganti sopir mengosongkan pilihan foto/TPS yang tidak sesuai.
- Jika sopir mempunyai beberapa armada penugasan, pilihannya dibatasi pada armada tersebut dan TPS mengikuti pilihan armadanya.
- Penugasan kosong atau gagal dimuat ditampilkan dengan jelas; tidak memilih unit milik sopir lain sebagai pengganti.

### FR-2 — Foto terverifikasi dan TPS tepat

- Foto yang dapat dilampirkan hanya berstatus `valid`, milik sopir terpilih, menggunakan armada yang sesuai, dan cocok dengan TPS yang dipilih.
- Cocokkan ID TPS bila tersedia; fallback data lama memakai nama lokasi yang dinormalisasi secara persis. Keterangan bebas atau kecamatan tidak dipakai sebagai pengganti kecocokan TPS.
- Memilih TPS A menampilkan foto TPS A; foto TPS B tidak tampil atau tersimpan untuk TPS A meskipun nama/keterangannya mirip.
- Pratinjau memperbesar foto yang benar-benar dipilih. Perubahan konteks tidak mempertahankan foto lama yang tidak cocok.
- Tidak mengubah foto Menunggu menjadi Valid melalui penyimpanan laporan. Pemeriksaan di server/database mengikuti aturan yang sama dengan form.

### FR-3 — Data pengangkutan dan BBM konsisten

- Rincian yang memakai foto mencantumkan sopir, TPS, armada, dan waktu pengangkutan dari bukti/perjalanan yang terkait, dalam WIB.
- Personel/kru mengikuti penugasan yang terkait dan tetap dibedakan dari nama sopir.
- Satu input biaya BBM tidak digandakan ketika mencakup beberapa TPS/foto. Total per sopir dan keseluruhan harus sesuai jumlah biaya yang benar-benar dicatat.
- Kegagalan penyimpanan mempertahankan isian dan keamanan retry yang sudah ada.

### FR-4 — Rekap bulanan dan filter sopir

- Pilihan bulan/tahun menetapkan hari pertama sampai hari terakhir bulan tersebut dalam WIB; rentang tanggal yang sudah ada dapat dipertahankan sebagai pilihan tambahan.
- Semua Sopir menghasilkan ringkasan keseluruhan dan rincian terkelompok per sopir. Satu Sopir hanya memuat data serta penugasan sopir tersebut.
- Rincian mencakup nama sopir, personel, armada, TPS, foto yang sesuai, tanggal pengangkutan, dan biaya BBM; urutan konsisten serta total BBM jelas.
- Foto disisipkan ke Excel, bukan hanya URL sementara. Sumber yang melebihi batas tidak dipotong diam-diam; batas 10.000 baris dan kegagalan pemuatan tetap ditangani.
- Jangan menyatakan penugasan sebagai pengangkutan yang telah dilakukan bila belum ada bukti yang memenuhi syarat.

## Keputusan yang masih terbuka

Untuk TPS yang ditugaskan tetapi belum memiliki foto Valid pada bulan terpilih:

- **A (direkomendasikan):** tetap tampil dalam rincian penugasan dengan keterangan `Belum ada bukti terverifikasi`; foto/tanggal aktual dan BBM yang belum dicatat tetap kosong, tanpa mengarang realisasi.
- **B:** tidak tampil pada rincian realisasi; laporan hanya memuat pengangkutan dengan bukti terverifikasi pada periode tersebut.

Keputusan implementasi: A. Form mencatat realisasi dari bukti Valid; penugasan tanpa bukti hanya menjadi baris informasi dalam rekap. Tanggal form membatasi bukti pada hari WIB yang dipilih; tanggal aktual dan armada tiap rincian disimpan dari bukti/perjalanan. Relasi `sopir_id` serta snapshot kru ditambahkan pada laporan agar sopir senama dan perubahan jadwal tidak mencampurkan riwayat. Data lama tanpa identitas yang dapat dipastikan tidak ditebak. Riwayat valid yang penugasannya kemudian berubah tetap dapat dilaporkan dari bukti perjalanan sebenarnya.

## Batasan dan penerimaan

- UI Indonesia, waktu WIB, responsif 320–1920 px, fokus serta aksesibilitas kontrol terjaga; gunakan komponen dan dependensi yang sudah tersedia.
- Akses Kabid/Admin, RLS, validasi input, dan foto privat dipertahankan. Data lama tidak dihapus untuk memperbaiki hubungan baru.
- Uji sopir senama, beberapa armada, TPS bernama mirip, foto valid/menunggu/tidak valid, foto milik sopir lain, pergantian pilihan, data kosong, sumber melebihi 60 foto, serta kegagalan jaringan.
- Uji bulan 28/29/30/31 hari dan batas WIB; satu/semua sopir; foto, tanggal, personel, armada, dan total BBM yang tepat tanpa duplikasi. Periksa workbook Excel dan browser, lalu jalankan tes, lint perubahan, serta build.
