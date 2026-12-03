-- =====================================================================
-- SILAPOR SAMPAH — Seed Data TPS dari Layanan Pengangkutan Sampah 2026
-- Jalankan di Supabase SQL Editor
-- =====================================================================

insert into public.tps (nama, kecamatan, alamat, is_active)
select distinct on (v.nama, v.kecamatan)
  v.nama,
  v.kecamatan,
  v.alamat,
  true
from (values
  -- Arm Roll 1 (Irman Hadiwijaya)
  ('RSUD 45 KUNINGAN', 'Kuningan', 'Jl. Jend. Sudirman No.68, Awirarangan, Kuningan'),
  ('RS. KMC LURAGUNG', 'Luragung', 'Jl. Raya Luragung, Kec. Luragung'),
  ('RS. PERMATA KUNINGAN', 'Kuningan', 'Jl. Cut Nyak Dien, Cijoho, Kec. Kuningan'),
  ('TERMINAL KERTAWANGUNAN', 'Sindangagung', 'Jl. Raya Kertawangunan, Kec. Sindangagung'),
  ('PERUM GRAHA MUTIARA SDRJ', 'Sindangagung', 'Perum Graha Mutiara Sindangagung'),
  ('PERUM ALAM ASRI KASTURI', 'Kuningan', 'Desa Kasturi, Kec. Kuningan'),
  ('PONPES HUSNUL KHOTIMAH', 'Jalaksana', 'Desa Maniskidul, Kec. Jalaksana'),
  ('SMAN 1 LURAGUNG', 'Luragung', 'Jl. Raya Luragung, Kec. Luragung'),
  ('DESA SIDARAJA', 'Ciawigebang', 'Desa Sidaraja, Kec. Ciawigebang'),
  ('DESA ANCARAN', 'Kuningan', 'Desa Ancaran, Kec. Kuningan'),

  -- Arm Roll 2 (Asep Sugiarto)
  ('RS. KMC SINDANG AGUNG', 'Sindangagung', 'Jl. Raya Sindangagung, Kec. Sindangagung'),
  ('DESA KADU AGUNG', 'Sindangagung', 'Desa Kaduagung, Kec. Sindangagung'),
  ('DESA KERTAUNGARAN', 'Sindangagung', 'Desa Kertaungaran, Kec. Sindangagung'),
  ('KELURAHAN SUKAMULYA CIGUGUR', 'Cigugur', 'Kel. Sukamulya, Kec. Cigugur'),
  ('LAPAS CIJOHO KUNINGAN', 'Kuningan', 'Kel. Cijoho, Kec. Kuningan'),
  ('PASAR DESA ANCARAN', 'Kuningan', 'Desa Ancaran, Kec. Kuningan'),
  ('PERUM PESONA M KASTURI', 'Kuningan', 'Perum Pesona Mutiara Kasturi, Kec. Kuningan'),
  ('TPS 3 R DESA RAGAWACANA', 'Kramatmulya', 'Desa Ragawacana, Kec. Kramatmulya'),

  -- Arm Roll 3 (Amin)
  ('DESA KERTAWANGUNAN', 'Sindangagung', 'Desa Kertawangunan, Kec. Sindangagung'),
  ('BTN CIGUGUR', 'Cigugur', 'BTN Cigugur, Kec. Cigugur'),
  ('KELURAHAN CIGUGUR', 'Cigugur', 'Kel. Cigugur, Kec. Cigugur'),
  ('PERUM PURI ASRI I DAN II', 'Cigugur', 'Perum Puri Asri I & II, Kec. Cigugur'),
  ('PERUM QUANTA CIGADUNG', 'Cigugur', 'Kel. Cigadung, Kec. Cigugur'),
  ('PERUM BUANA CIGADUNG RESIDENCE', 'Cigugur', 'Kel. Cigadung, Kec. Cigugur'),

  -- Arm Roll 4 (Eman Sarman)
  ('UNIKU', 'Kuningan', 'Kampus Universitas Kuningan, Cut Nyak Dien'),
  ('DESA GARAWANGI', 'Garawangi', 'Desa Garawangi, Kec. Garawangi'),
  ('DESA CIKANANGA', 'Garawangi', 'Desa Cikananga, Kec. Garawangi'),
  ('KELURAHAN WINDUHERANG', 'Cigugur', 'Kel. Winduherang, Kec. Cigugur'),
  ('SMKN 03 GUNUNG KELING', 'Cigugur', 'Jl. Raya Gunung Keling, Kec. Cigugur'),
  ('RS. JANTUNG HASNA MEDICA', 'Kuningan', 'Jl. RE. Martadinata, Kec. Kuningan'),
  ('SUKAMULYA GARAWANGI', 'Garawangi', 'Desa Sukamulya, Kec. Garawangi'),
  ('DESA KARAMAT WANGI', 'Garawangi', 'Desa Karamatwangi, Kec. Garawangi'),

  -- Arm Roll 5 (Uri Syamsuri)
  ('PT. GALIH ESTETIKA', 'Cilimus', 'Kawasan Industri Kec. Cilimus'),
  ('SANGKAN RESORT AQUA PARK', 'Cilimus', 'Jl. Raya Bandorasa Wetan, Kec. Cilimus'),
  ('OBYEK WISATA LINGGAR JATI', 'Cilimus', 'Desa Linggarjati, Kec. Cilimus'),
  ('PERUM GRIYA KUNINGAN P', 'Kuningan', 'Perum Griya Kuningan, Kec. Kuningan'),
  ('DESA NANGERANG', 'Jalaksana', 'Desa Nangerang, Kec. Jalaksana'),
  ('DESA WIDARASARI', 'Kramatmulya', 'Desa Widarasari, Kec. Kramatmulya'),
  ('RSU LINGGA JATI', 'Cilimus', 'Jl. Raya Bandorasa Wetan, Kec. Cilimus'),
  ('KODIM, KIC, SETDA', 'Kuningan', 'Komplek Perkantoran Pemda Kuningan'),

  -- Arm Roll 6 (Engkus Kusdiana)
  ('DESA PURWASARI', 'Garawangi', 'Desa Purwasari, Kec. Garawangi'),
  ('BKPSDM CIKASO', 'Kramatmulya', 'Desa Cikaso, Kec. Kramatmulya'),
  ('POLRES KUNINGAN', 'Kuningan', 'Jl. RE. Martadinata No.526, Kuningan'),
  ('PONPES AD SHIDQU SAMPORA', 'Cilimus', 'Desa Sampora, Kec. Cilimus'),
  ('PONPES AL KAUTSAR CILIMUS', 'Cilimus', 'Kec. Cilimus'),
  ('PT. ZEBRA ASABA INDUSTRIES', 'Cilimus', 'Jl. Raya Cilimus, Kec. Cilimus'),
  ('PONPES AL IKHLAS PUTRI CIOMAS', 'Ciawigebang', 'Desa Ciomas, Kec. Ciawigebang'),
  ('RS. MITRA HUSADA', 'Ciawigebang', 'Jl. Raya Ciawigebang, Kec. Ciawigebang'),
  ('PERUM ALAM ASRI CIAWI', 'Ciawigebang', 'Kec. Ciawigebang'),

  -- Arm Roll 7 (Fajar Andrika)
  ('KEL. AWIRARANGAN', 'Kuningan', 'Kel. Awirarangan, Kec. Kuningan'),
  ('DESA CITIUSARI', 'Garawangi', 'Desa Citiusari, Kec. Garawangi'),
  ('DESA BAYUNING', 'Kadugede', 'Desa Bayuning, Kec. Kadugede'),
  ('KELURAHAN CIPARI', 'Cigugur', 'Kel. Cipari, Kec. Cigugur'),
  ('PASAR DESA KADUGEDE', 'Kadugede', 'Pasar Kadugede, Kec. Kadugede'),
  ('PERUM CIHARENDONG KENCANA', 'Kuningan', 'Kel. Ciharendong, Kec. Kuningan'),
  ('DESA SINDANG SARI', 'Sindangagung', 'Desa Sindangsari, Kec. Sindangagung'),

  -- Dump Truck 8 - 22 (Titik Lokasi Utama)
  ('PUSPA SILIWANGI', 'Kuningan', 'Jl. Siliwangi, Taman Kota Kuningan'),
  ('PASAR DARURAT TAMKOT', 'Kuningan', 'Jl. Veteran, Kuningan Kota'),
  ('KELURAHAN CIGINTUNG', 'Kuningan', 'Kel. Cigintung, Kec. Kuningan'),
  ('BTN CIJOHO & YOGYA', 'Kuningan', 'Jl. RE. Martadinata, Cijoho, Kuningan'),
  ('PERUM CIPORANG', 'Kuningan', 'Kel. Ciporang, Kec. Kuningan'),
  ('PERUM GRIYA SARASI', 'Kuningan', 'Kec. Kuningan'),
  ('PERUM BUMI KUNINGAN MAS', 'Kuningan', 'Kec. Kuningan'),
  ('PERUM PLATINUM', 'Kuningan', 'Kec. Kuningan'),
  ('PERUM GRIYA SINDANG ASRI', 'Lebakwangi', 'Kec. Lebakwangi'),
  ('PERUM GRIYA CENDANA PAGUNDAN', 'Lebakwangi', 'Desa Pagundan, Kec. Lebakwangi'),
  ('DESA KEDUNG ARUM', 'Kuningan', 'Desa Kedungarum, Kec. Kuningan'),
  ('KELURAHAN CIPORANG', 'Kuningan', 'Kel. Ciporang, Kec. Kuningan'),
  ('PASAR BARU KUNINGAN', 'Kuningan', 'Jl. Juanda, Pasar Baru Kuningan'),
  ('PASAR KRAMAT MULYA', 'Kramatmulya', 'Jl. Raya Kramatmulya, Kec. Kramatmulya'),
  ('BTN SANGKANURIP (HOTEL SUTAN RAJA)', 'Cigandamekar', 'Desa Sangkanurip, Kec. Cigandamekar'),
  ('DESA BABATAN', 'Kadugede', 'Desa Babatan, Kec. Kadugede'),
  ('KSM LURAGUNG', 'Luragung', 'Kec. Luragung'),
  ('ARUNIKA CIGUGUR', 'Cigugur', 'Kawasan Palutungan, Kec. Cigugur'),
  ('KOMPLEK STADION MASHUD', 'Kuningan', 'Jl. Aruji Kartawinata, Karangasem'),
  ('DESA KARANG TAWANG', 'Kuningan', 'Desa Karangtawang, Kec. Kuningan'),
  ('BABAKAN CIGADUNG', 'Cigugur', 'Kel. Cigadung, Kec. Cigugur'),
  ('HOTEL PURNAMA MULYA CIGUGUR', 'Cigugur', 'Kec. Cigugur'),
  ('RS. SEKAR KAMULYAN CIGUGUR', 'Cigugur', 'Jl. Rumah Sakit No.28, Cigugur'),
  ('PERUM JANANURAGA', 'Cigugur', 'Kec. Cigugur'),
  ('PASAR CILIMUS', 'Cilimus', 'Jl. Raya Cilimus, Kec. Cilimus'),
  ('DESA CIKUBANGSARI', 'Kramatmulya', 'Desa Cikubangsari, Kec. Kramatmulya'),
  ('DESA CILAJA', 'Kramatmulya', 'Desa Cilaja, Kec. Kramatmulya'),
  ('DESA CILEULEUY', 'Cigugur', 'Desa Cileuleuy, Kec. Cigugur'),
  ('PERUM BUNGA LESTARI', 'Jalaksana', 'Kec. Jalaksana'),
  ('PASAR DESA CIPUTAT', 'Ciawigebang', 'Desa Ciputat, Kec. Ciawigebang'),
  ('RM. SAUNG GUNUNG', 'Sindangagung', 'Jl. Raya Sindangagung, Kec. Sindangagung'),
  ('RM. CIBIUK & KASTURI PERDANA', 'Kuningan', 'Desa Kasturi, Kec. Kuningan'),
  ('AUTO 2000 & KUNINGAN MEGA BANGUNAN', 'Kuningan', 'Jl. RE. Martadinata, Ancaran, Kuningan'),
  ('PERUM GRIYA NUANSA LESTARI', 'Kuningan', 'Kec. Kuningan'),
  ('PERUM ABDI NEGARA CIGINTUNG', 'Kuningan', 'Kel. Cigintung, Kec. Kuningan'),
  ('DESA GERBA', 'Kramatmulya', 'Desa Gerba, Kec. Kramatmulya'),
  ('HOTEL SANGKAN INDAH', 'Cilimus', 'Sangkanurip / Cilimus'),
  ('KELURAHAN CIRENDANG', 'Kuningan', 'Kel. Cirendang, Kec. Kuningan'),
  ('RM. TERAS MAHAR', 'Kuningan', 'Kec. Kuningan'),
  ('DESA TARAJU & PUSKESMAS CIPICUNG', 'Cipicung', 'Desa Taraju, Kec. Cipicung'),
  ('DESA GANDASOLI', 'Kramatmulya', 'Desa Gandasoli, Kec. Kramatmulya'),
  ('DESA PAJAMBON', 'Kramatmulya', 'Desa Pajambon, Kec. Kramatmulya'),
  ('DESA DUKUHLOR', 'Sindangagung', 'Desa Dukuhlor, Kec. Sindangagung'),
  ('DESA CIBENTANG', 'Kramatmulya', 'Desa Cibentang, Kec. Kramatmulya'),
  ('KELURAHAN WINDUHAJI', 'Kuningan', 'Kel. Winduhaji, Kec. Kuningan'),
  ('PERUM BOJONG SERANG', 'Kuningan', 'Kel. Winduhaji, Kec. Kuningan'),
  ('KEL. WINDU SENGKAHAN', 'Kuningan', 'Kel. Windusengkahan, Kec. Kuningan'),
  ('DESA PADAREK', 'Kuningan', 'Desa Padarek, Kec. Kuningan'),
  ('PERUM GRIYA ALANA', 'Kuningan', 'Kec. Kuningan'),
  ('DPRD ANCARAN', 'Kuningan', 'Jl. RE. Martadinata, Ancaran, Kuningan'),
  ('KELURAHAN CIGADUNG', 'Cigugur', 'Kel. Cigadung, Kec. Cigugur'),
  ('MAN CIGUGUR', 'Cigugur', 'Kec. Cigugur'),
  ('PERUM TAMAN ANGGREK', 'Cigugur', 'Kec. Cigugur'),
  ('PERUM PESONA ANGGREK', 'Cigugur', 'Kec. Cigugur'),
  ('SMAN 1 CILIMUS - WISMA PEPABRI', 'Cilimus', 'Kec. Cilimus')
) as v(nama, kecamatan, alamat)
where not exists (
  select 1 from public.tps t
  where lower(t.nama) = lower(v.nama) and lower(t.kecamatan) = lower(v.kecamatan)
);
