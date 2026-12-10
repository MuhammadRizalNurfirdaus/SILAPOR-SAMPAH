# Validasi Data Sopir

Permintaan pengguna: lanjutkan sesi `ses_da648d4f6ffeOT35ziNqzyXFRt` sampai tuntas, serta wajibkan Akun Login Sopir, Nama Sopir, dan Armada yang Dipakai. Nomor HP opsional; jika diisi harus nomor Indonesia berawalan 08 dan input salah menampilkan alert.

- Gunakan form tambah/ubah yang sudah ada, komponen Alert dan Input, serta validasi Zod yang sama pada klien dan server.
- Akun dan armada harus UUID yang valid; nama tetap 2–100 karakter.
- Nomor HP kosong disimpan sebagai null; nomor terisi berupa 10–13 digit, diawali 08 dan digit ketiga 1–9. Spasi di awal/akhir dipangkas; +62, huruf, spasi internal, dan tanda hubung ditolak.
- Gagal validasi mempertahankan isian, menampilkan alert dan pesan per field, serta memfokuskan field pertama yang salah.
- Gunakan satu skema bersama agar aturan form dan server tidak berbeda. Alternatif validasi terpisah lebih rawan tidak sinkron; perubahan skema database tidak diperlukan.
- Pertahankan hak akses Admin, pemeriksaan peran akun Sopir, pemeriksaan armada, dan penanganan akun duplikat.
- Verifikasi kembali GPS, dropdown status, dan total TPS × hari × sesi dari sesi terdahulu.
