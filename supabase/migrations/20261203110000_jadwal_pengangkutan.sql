-- =====================================================================
-- SILAPOR SAMPAH — Jadwal layanan pengangkutan sampah TA 2026
-- Nomor 1–7 = arm roll, nomor 8 ke atas = dump truck
-- =====================================================================

create table public.jadwal_pengangkutan (
  id            uuid primary key default gen_random_uuid(),
  no            int not null unique check (no > 0),
  pengemudi     text not null,
  armada        text not null unique,
  jenis_armada  text not null check (jenis_armada in ('arm_roll', 'dump_truck')),
  lokasi        text[] not null default '{}',
  created_at    timestamptz not null default now()
);

alter table public.jadwal_pengangkutan enable row level security;

create policy jadwal_pengangkutan_select_staff on public.jadwal_pengangkutan
  for select to authenticated
  using (public.is_kabid_or_admin());

insert into public.jadwal_pengangkutan (no, pengemudi, armada, jenis_armada, lokasi) values
(1,  'Irman Hadiwijaya', 'E 8063 Z', 'arm_roll', array['RSUD 45 Kuningan','RS KMC Luragung','RS Permata Kuningan','Terminal Kertawangunan','Perum Graha Mutiara SDRJ','Perum Alam Asri Kasturi','Ponpes Husnul Khotimah','SMAN 1 Luragung','Desa Sidaraja','Desa Ancaran']),
(2,  'Asep Sugiarto', 'E 8040 Z', 'arm_roll', array['RS KMC Sindang Agung','Desa Kadu Agung','Desa Kertaungaran','Kel. Sukamulya Cigugur','Lapas Cijoho Kuningan','Pasar Desa Ancaran','Perum Pesona M Kasturi','TPS 3R Desa Ragawacana']),
(3,  'Amin', 'E 8328 Z', 'arm_roll', array['Desa Kertawangunan','BTN Cigugur','Kelurahan Cigugur','Perum Puri Asri I dan II','Perum Quanta Cigadung','Perum Buana Cigadung Residence']),
(4,  'Eman Sarman', 'E 8124 Z', 'arm_roll', array['Uniku','Desa Garawangi','Desa Cikananga','Kel. Windu Herang','SMKN 03 Gunung Keling','RS Jantung Hasna Medica','Sukamulya Garawangi','Desa Karamat Wangi']),
(5,  'Uri Syamsuri', 'E 8125 Z', 'arm_roll', array['PT Galih Estetika','Sangkan Resort Aqua Park','Obyek Wisata Linggar Jati','Perum Griya Kuningan P']),
(6,  'Engkus Kusdiana', 'E 8065 Y', 'arm_roll', array['Desa Purwasari','BKPSDM Cikaso','Polres Kuningan','Ponpes Ad Shidqu Sampora','Ponpes Al Kautsar Cilimus','PT Zebra Asaba Industries','Ponpes Al Ikhlas Putri Ciomas','RS Mitra Husada','Perum Alam Asri Ciawi']),
(7,  'Fajar Andrika', 'E 8037 Y', 'arm_roll', array['Kel. Awirarangan','Desa Citiusari','Desa Bayuning','Kelurahan Cipari','Pasar Desa Kadugede','Perum Ciharendong Kencana','Desa Sindang Sari']),
(8,  'Nano Romansyah', 'E 8049 Z', 'dump_truck', array['Jl. Siliwangi dari Tamkot s/d Tugu Batas Kota Cilowa','Jl. Veteran s/d Simpang Empat Pasar Darurat Tamkot','Puspa Siliwangi']),
(9,  'Noris Susanto', 'E 8005 Z', 'dump_truck', array['Jl. Re. Martadinata dari Simpang 3 (Jl Juanda) s/d POM Bensin Kertawangunan','BTN Cijoho dan Yogya','Perum Ciporang','Perum Griya Sarasi','Perum Bumi Kuningan Mas','Perum Platinum','Kel. Cigintung']),
(10, 'Momon A.R', 'E 8007 Z', 'dump_truck', array['Jl. Pramuka dari Simpang 3 s/d Lembur Sukun','SMPN 1 Kuningan Jl. Ramajaksa','Blok Sida Purna dan jalan','Kel. Windu Herang','Perum Griya Sindang Asri Lebak Wangi']),
(11, 'Indra', 'E 8014 Z', 'dump_truck', array['Jl. Otista, Jl. Dewi Sartika, Jl. Ewangga dan Jl. Salawati','Desa Kedung Arum','Ciporang']),
(12, 'Nana Aryana', 'E 8015 Z', 'dump_truck', array['Jl. Re. Martadinata dari Lampu Merah Cijoho s/d Simpang 3 Cijoho','Jl. Juanda Simpang 3 Cijoho s/d Pasar Baru Toko OKI']),
(13, 'Edi Darmadi', 'E 8019 Z', 'dump_truck', array['Jl. Provinsi Mulai Pasar Kramat Mulya s/d Caracas (Komplek Perhotelan), Desa Cilimus, BTN','Sangkanurip (Hotel Sutan Raja)']),
(14, 'Suardi', 'E 8016 Z', 'dump_truck', array['Jalan Kadugede Cipondok','Jl. Veteran (Lamping) s/d Pasar Darurat','Jl. Kel Cigadung','Desa Babatan','KSM Luragung','Arunika']),
(15, 'Durahim', 'E 8017 Z', 'dump_truck', array['Jl. Syeh Maulana Akbar-Afidik-Ahmad Yani-Eyang Weri Awirarangan-Aruji-Aruji Karangasem-Komplek Stadion-Pandapa Paramarta-Jl. Aruji Kartawinata Krg Asem','Desa Karang Tawang']),
(16, 'Salmon', 'E 8018 Z', 'dump_truck', array['Kel. Kuningan/Cipicung (pagi)','Babakan Cigadung - Lingk Kel. Cigugur','Hotel Purnama Mulya Cigugur','RS Sekar Kamulyan Cigugur','Perum Jananuraga','Pasar Cilimus (siang)','Desa Cikubangsari','Desa Cilaja','Desa Cileuleuy']),
(17, 'Dede Sandriyanto', 'E 8022 Y', 'dump_truck', array['Kel. Cijoho - Toserba Fajar Jlksn - SMP JLKS - Ciniru JLKSNA (pagi)','Perum Bunga Lestari','Pasar Desa Ciputat (siang)']),
(18, 'Ahmad Nuryanto', 'E 8062 Z', 'dump_truck', array['Jalan Sindang Agung s/d Ancaran','RM Saung Gunung','RM Cibiuk - Perum Kasturi Perdana']),
(19, 'Deni Sardeni', 'E 8006 Z', 'dump_truck', array['Jl. Raya Cirendang - Kel. Cirendang','Jl. Raya Gunung Keling','RM Teras Mahar','Desa Taraju, Puskesmas Cipicung','Desa Gandasoli','Desa Pajambon','Desa Dukuh Lor','Desa Cibentang']),
(20, 'Yaya', 'E 8035 Z', 'dump_truck', array['Jalur Jln Windu Haji s/d Sudirman','Kelurahan Winduhaji','Perum Bojong Serang']),
(21, 'Didi Oreg', 'E 8132 Z', 'dump_truck', array['Jl. Cut Nya Dien - Cijoho Landeuh','Kel. Windu Sengkahan','Desa Padarek']),
(22, 'Yusuf', 'E 8131 Z', 'dump_truck', array['Perum Griya Alana','Cijoho dan Jl. Wijaya Kusuma','Jalan RE Martadinata / DPRD Ancaran','Kel. Cigadung, Babakan Cigadung','MAN Cigugur','Perum Taman Anggrek','Perum Pesona Anggrek','SMAN 1 Cilimus - Wisma Pepabri Cilimus','Babakan Cigadung (pagi-siang)']);
