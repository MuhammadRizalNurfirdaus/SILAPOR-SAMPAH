-- =====================================================================
-- SILAPOR SAMPAH — Data Layanan Pengangkutan Sampah Tahun 2026
-- Nomor 1–7: Arm Roll | Nomor 8–22: Dump Truck
-- Jalankan di Supabase SQL Editor atau `supabase db push`
-- =====================================================================

-- 1. Buat tabel jadwal_pengangkutan jika belum ada
create table if not exists public.jadwal_pengangkutan (
  id             uuid primary key default gen_random_uuid(),
  nomor_urut     integer not null,
  pengemudi      text not null,
  pengangkut     text,
  armada_id      uuid references public.armada(id) on delete set null,
  plat_nomor     text not null,
  jenis_armada   text not null check (jenis_armada in ('Arm Roll', 'Dump Truck')),
  lokasi         text not null,
  jml_per_minggu integer not null default 1 check (jml_per_minggu >= 0),
  senin          boolean not null default false,
  selasa         boolean not null default false,
  rabu           boolean not null default false,
  kamis          boolean not null default false,
  jumat          boolean not null default false,
  sabtu          boolean not null default false,
  minggu         boolean not null default false,
  keterangan     text,
  tahun          integer not null default 2026,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (nomor_urut, plat_nomor, lokasi, tahun)
);

create index if not exists idx_jadwal_armada_id on public.jadwal_pengangkutan (armada_id);
create index if not exists idx_jadwal_nomor_urut on public.jadwal_pengangkutan (nomor_urut);

-- Trigger updated_at
drop trigger if exists trg_jadwal_pengangkutan_updated on public.jadwal_pengangkutan;
create trigger trg_jadwal_pengangkutan_updated
  before update on public.jadwal_pengangkutan
  for each row execute function public.set_updated_at();

-- RLS
alter table public.jadwal_pengangkutan enable row level security;

drop policy if exists "Jadwal dapat dibaca publik dan staf" on public.jadwal_pengangkutan;
create policy "Jadwal dapat dibaca publik dan staf"
  on public.jadwal_pengangkutan for select
  using (true);

drop policy if exists "Admin dan Kabid kelola jadwal" on public.jadwal_pengangkutan;
create policy "Admin dan Kabid kelola jadwal"
  on public.jadwal_pengangkutan for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'kabid') and p.is_active = true
    )
  );

-- 2. Upsert 22 Armada (No 1-7 Arm Roll, No 8-22 Dump Truck)
insert into public.armada (plat_nomor, jenis, wilayah, status, is_active) values
  ('E 8063 Z', 'Arm Roll', 'Kuningan / Luragung / Ancaran', 'garasi', true),
  ('E 8040 Z', 'Arm Roll', 'Sindang Agung / Cigugur / Kasturi', 'garasi', true),
  ('E 8328 Z', 'Arm Roll', 'Kertawangunan / Cigugur / Cigadung', 'garasi', true),
  ('E 8124 Z', 'Arm Roll', 'Garawangi / Winduherang / Kuningan', 'garasi', true),
  ('E 8125 Z', 'Arm Roll', 'Cilimus / Linggarjati / Setda', 'garasi', true),
  ('E 8065 Y', 'Arm Roll', 'Purwasari / Cikaso / Cilimus', 'garasi', true),
  ('E 8037 Y', 'Arm Roll', 'Awirarangan / Cipari / Kadugede', 'garasi', true),
  ('E 8049 Z', 'Dump Truck', 'Tamkot / Siliwangi / Veteran', 'garasi', true),
  ('E 8005 Z', 'Dump Truck', 'RE. Martadinata / Cijoho / Ciporang', 'garasi', true),
  ('E 8007 Z', 'Dump Truck', 'Pramuka / Winduherang / Pagundan', 'garasi', true),
  ('E 8014 Z', 'Dump Truck', 'Otista / Dewi Sartika / Kedung Arum', 'garasi', true),
  ('E 8015 Z', 'Dump Truck', 'RE. Martadinata / Cijoho / Pasar Baru', 'garasi', true),
  ('E 8019 Z', 'Dump Truck', 'Kramatmulya / Caracas / Cilimus', 'garasi', true),
  ('E 8016 Z', 'Dump Truck', 'Kadugede / Veteran / Cigadung', 'garasi', true),
  ('E 8017 Z', 'Dump Truck', 'Syeh Maulana Akbar / Karangasem', 'garasi', true),
  ('E 8018 Z', 'Dump Truck', 'Kuningan / Cigugur / Pasar Cilimus', 'garasi', true),
  ('E 8022 Y', 'Dump Truck', 'Cijoho / Jalaksana / Pasar Ciputat', 'garasi', true),
  ('E 8062 Z', 'Dump Truck', 'Sindang Agung / Ancaran / Kasturi', 'garasi', true),
  ('E 8006 Z', 'Dump Truck', 'Cirendang / Gunung Keling / Cipicung', 'garasi', true),
  ('E 8035 Z', 'Dump Truck', 'Winduhaji / Sudirman / Bojong Serang', 'garasi', true),
  ('E 8132 Z', 'Dump Truck', 'Cut Nyak Dien / Windusengkahan', 'garasi', true),
  ('E 8131 Z', 'Dump Truck', 'Cijoho / Ancaran / Cigadung / Cilimus', 'garasi', true)
on conflict (plat_nomor) do update
  set jenis = excluded.jenis,
      wilayah = excluded.wilayah,
      is_active = true;

-- 3. Seed Data Jadwal Pengangkutan Tahun 2026 (No 1-22)
insert into public.jadwal_pengangkutan (
  nomor_urut, pengemudi, pengangkut, armada_id, plat_nomor, jenis_armada,
  lokasi, jml_per_minggu, senin, selasa, rabu, kamis, jumat, sabtu, minggu, keterangan, tahun
)
select
  v.nomor_urut,
  v.pengemudi,
  v.pengangkut,
  a.id,
  v.plat_nomor,
  v.jenis_armada,
  v.lokasi,
  v.jml_per_minggu,
  v.senin, v.selasa, v.rabu, v.kamis, v.jumat, v.sabtu, v.minggu,
  v.keterangan,
  2026
from (values
  -- NO 1: IRMAN HADIWIJAYA (E 8063 Z) - Arm Roll
  (1, 'IRMAN HADIWIJAYA', null, 'E 8063 Z', 'Arm Roll', 'RSUD 45 KUNINGAN', 3, false, true, false, true, false, true, false, null),
  (1, 'IRMAN HADIWIJAYA', null, 'E 8063 Z', 'Arm Roll', 'RS. KMC LURAGUNG', 1, true, false, false, false, false, false, false, 'Kondisional'),
  (1, 'IRMAN HADIWIJAYA', null, 'E 8063 Z', 'Arm Roll', 'RS. PERMATA KUNINGAN', 3, false, true, false, true, false, true, false, null),
  (1, 'IRMAN HADIWIJAYA', null, 'E 8063 Z', 'Arm Roll', 'TERMINAL KERTAWANGUNAN', 1, true, false, false, false, false, false, false, null),
  (1, 'IRMAN HADIWIJAYA', null, 'E 8063 Z', 'Arm Roll', 'PERUM GRAHA MUTIARA SDRJ', 1, false, false, true, false, false, false, false, null),
  (1, 'IRMAN HADIWIJAYA', null, 'E 8063 Z', 'Arm Roll', 'PERUM ALAM ASRI KASTURI', 2, false, false, true, false, false, true, false, null),
  (1, 'IRMAN HADIWIJAYA', null, 'E 8063 Z', 'Arm Roll', 'PONPES HUSNUL KHOTIMAH', 2, true, false, false, true, false, false, false, null),
  (1, 'IRMAN HADIWIJAYA', null, 'E 8063 Z', 'Arm Roll', 'SMAN 1 LURAGUNG', 1, false, true, false, false, false, false, false, null),
  (1, 'IRMAN HADIWIJAYA', null, 'E 8063 Z', 'Arm Roll', 'DESA SIDARAJA', 1, false, false, false, true, false, false, false, null),
  (1, 'IRMAN HADIWIJAYA', null, 'E 8063 Z', 'Arm Roll', 'DESA ANCARAN', 3, false, false, true, false, false, true, true, null),

  -- NO 2: ASEP SUGIARTO (E 8040 Z) - Arm Roll
  (2, 'ASEP SUGIARTO', null, 'E 8040 Z', 'Arm Roll', 'RS. KMC SINDANG AGUNG', 1, true, false, false, false, false, false, false, null),
  (2, 'ASEP SUGIARTO', null, 'E 8040 Z', 'Arm Roll', 'DESA KADU AGUNG', 2, false, false, true, false, false, true, false, null),
  (2, 'ASEP SUGIARTO', null, 'E 8040 Z', 'Arm Roll', 'DESA KERTAUANGARAN', 3, false, true, false, false, true, false, true, null),
  (2, 'ASEP SUGIARTO', null, 'E 8040 Z', 'Arm Roll', 'KELURAHAN SUKAMULYA CIGUGUR', 3, true, false, false, true, false, false, true, null),
  (2, 'ASEP SUGIARTO', null, 'E 8040 Z', 'Arm Roll', 'LAPAS CIJOHO KUNINGAN', 1, false, true, false, false, false, false, false, null),
  (2, 'ASEP SUGIARTO', null, 'E 8040 Z', 'Arm Roll', 'PASAR DESA ANCARAN', 2, false, false, true, false, false, true, false, null),
  (2, 'ASEP SUGIARTO', null, 'E 8040 Z', 'Arm Roll', 'PERUM PESONA M KASTURI', 2, true, false, false, true, false, false, false, null),
  (2, 'ASEP SUGIARTO', null, 'E 8040 Z', 'Arm Roll', 'TPS 3 R DESA RAGAWACANA', 2, false, true, false, false, true, false, false, null),

  -- NO 3: AMIN (E 8328 Z) - Arm Roll
  (3, 'AMIN', null, 'E 8328 Z', 'Arm Roll', 'DESA KERTAWANGUNAN', 2, true, false, false, true, false, false, false, null),
  (3, 'AMIN', null, 'E 8328 Z', 'Arm Roll', 'BTN CIGUGUR', 2, false, true, false, false, true, false, false, null),
  (3, 'AMIN', null, 'E 8328 Z', 'Arm Roll', 'KELURAHAN CIGUGUR', 2, false, false, true, false, false, true, false, null),
  (3, 'AMIN', null, 'E 8328 Z', 'Arm Roll', 'PERUM PURI ASRI I DAN II', 2, true, false, false, true, false, false, false, null),
  (3, 'AMIN', null, 'E 8328 Z', 'Arm Roll', 'PERUM QUANTA CIGADUNG', 1, false, true, false, false, false, false, false, null),
  (3, 'AMIN', null, 'E 8328 Z', 'Arm Roll', 'PERUM BUANA CIGADUNG RESIDENCE', 1, false, false, false, false, false, false, true, null),

  -- NO 4: EMAN SARMAN (E 8124 Z) - Arm Roll
  (4, 'EMAN SARMAN', null, 'E 8124 Z', 'Arm Roll', 'UNIKU', 2, false, true, false, false, true, false, false, null),
  (4, 'EMAN SARMAN', null, 'E 8124 Z', 'Arm Roll', 'DESA GARAWANGI', 3, true, false, false, true, true, false, false, null),
  (4, 'EMAN SARMAN', null, 'E 8124 Z', 'Arm Roll', 'DESA CIKANANGA', 1, false, false, true, false, false, false, false, null),
  (4, 'EMAN SARMAN', null, 'E 8124 Z', 'Arm Roll', 'KELURAHAN WINDU HERANG', 4, false, true, false, true, false, true, true, null),
  (4, 'EMAN SARMAN', null, 'E 8124 Z', 'Arm Roll', 'SMKN 03 GUNUNG KELING', 1, false, false, false, false, false, true, false, null),
  (4, 'EMAN SARMAN', null, 'E 8124 Z', 'Arm Roll', 'RS. JANTUNG HASNA MEDICA', 2, false, true, false, false, false, true, false, null),
  (4, 'EMAN SARMAN', null, 'E 8124 Z', 'Arm Roll', 'SUKAMULYA GARAWANGI', 2, true, false, false, true, false, false, false, null),
  (4, 'EMAN SARMAN', null, 'E 8124 Z', 'Arm Roll', 'DESA KARAMAT WANGI', 2, true, false, false, false, true, false, false, null),

  -- NO 5: URI SYAMSURI (E 8125 Z) - Arm Roll
  (5, 'URI SYAMSURI', null, 'E 8125 Z', 'Arm Roll', 'PT. GALIH ESTETIKA', 3, false, true, true, false, false, true, false, null),
  (5, 'URI SYAMSURI', null, 'E 8125 Z', 'Arm Roll', 'SANGKAN RESORT AQUA PARK', 2, false, false, true, true, false, false, false, null),
  (5, 'URI SYAMSURI', null, 'E 8125 Z', 'Arm Roll', 'OBYEK WISATA LINGGAR JATI', 1, false, false, true, false, false, false, false, null),
  (5, 'URI SYAMSURI', null, 'E 8125 Z', 'Arm Roll', 'PERUM GRIYA KUNINGAN P', 2, false, false, false, false, false, true, true, null),
  (5, 'URI SYAMSURI', null, 'E 8125 Z', 'Arm Roll', 'DESA NANGERANG', 2, true, false, false, false, true, false, false, null),
  (5, 'URI SYAMSURI', null, 'E 8125 Z', 'Arm Roll', 'DESA WIDARASARI', 1, false, false, false, false, false, true, false, null),
  (5, 'URI SYAMSURI', null, 'E 8125 Z', 'Arm Roll', 'RSU LINGGA JATI', 2, false, false, true, false, true, false, false, null),
  (5, 'URI SYAMSURI', null, 'E 8125 Z', 'Arm Roll', 'KODIM, KIC, SETDA', 2, true, false, false, false, true, false, false, null),

  -- NO 6: ENGKUS KUSDIANA (E 8065 Y) - Arm Roll
  (6, 'ENGKUS KUSDIANA', null, 'E 8065 Y', 'Arm Roll', 'DESA PURWASARI', 3, true, true, false, false, false, false, true, null),
  (6, 'ENGKUS KUSDIANA', null, 'E 8065 Y', 'Arm Roll', 'BKPSDM CIKASO', 1, false, false, true, false, false, false, false, null),
  (6, 'ENGKUS KUSDIANA', null, 'E 8065 Y', 'Arm Roll', 'POLRES KUNINGAN', 1, false, false, false, true, false, false, false, null),
  (6, 'ENGKUS KUSDIANA', null, 'E 8065 Y', 'Arm Roll', 'PONPES AD SHIDQU SAMPORA', 2, true, false, false, false, false, true, false, null),
  (6, 'ENGKUS KUSDIANA', null, 'E 8065 Y', 'Arm Roll', 'PONPES AL KAUTSAR CILIMUS', 1, false, false, false, false, false, true, false, null),
  (6, 'ENGKUS KUSDIANA', null, 'E 8065 Y', 'Arm Roll', 'PT. ZEBRA ASABA INDUSTRIES', 1, false, true, false, false, false, false, false, null),
  (6, 'ENGKUS KUSDIANA', null, 'E 8065 Y', 'Arm Roll', 'PONPES AL IKHLAS PUTRI CIOMAS', 1, false, false, false, false, true, false, false, null),
  (6, 'ENGKUS KUSDIANA', null, 'E 8065 Y', 'Arm Roll', 'RS. MITRA HUSADA', 1, false, false, false, true, false, false, false, null),
  (6, 'ENGKUS KUSDIANA', null, 'E 8065 Y', 'Arm Roll', 'PERUM ALAM ASRI CIAWI', 1, false, false, true, false, false, false, false, null),

  -- NO 7: FAJAR ANDRIKA (E 8037 Y) - Arm Roll
  (7, 'FAJAR ANDRIKA', null, 'E 8037 Y', 'Arm Roll', 'KEL. AWIRARANGAN', 2, false, false, true, false, true, false, false, null),
  (7, 'FAJAR ANDRIKA', null, 'E 8037 Y', 'Arm Roll', 'DESA CITIUSARI', 1, true, false, false, false, false, false, false, null),
  (7, 'FAJAR ANDRIKA', null, 'E 8037 Y', 'Arm Roll', 'DESA BAYUNING', 3, true, false, true, false, false, true, false, null),
  (7, 'FAJAR ANDRIKA', null, 'E 8037 Y', 'Arm Roll', 'KELURAHAN CIPARI', 3, true, false, true, false, false, true, false, null),
  (7, 'FAJAR ANDRIKA', null, 'E 8037 Y', 'Arm Roll', 'PASAR DESA KADUGEDE', 1, false, false, false, true, false, false, false, null),
  (7, 'FAJAR ANDRIKA', null, 'E 8037 Y', 'Arm Roll', 'PERUM CIHARENDONG KENCANA', 2, false, true, false, false, false, true, false, null),
  (7, 'FAJAR ANDRIKA', null, 'E 8037 Y', 'Arm Roll', 'DESA SINDANG SARI', 3, true, false, false, false, true, false, true, 'Kondisional'),

  -- NO 8: NANO ROMANSYAH (E 8049 Z) - Dump Truck
  (8, 'NANO ROMANSYAH', 'NONO, YADI, PARMAN, ANA HERDIANA, DIKY, YUSUF, TOTO, IYAN', 'E 8049 Z', 'Dump Truck', 'JL. SILIWANGI DARI TAMKOT S/D TUGU BATAS KOTA CILOWA', 7, true, true, true, true, true, true, true, 'Pagi'),
  (8, 'NANO ROMANSYAH', 'NONO, YADI, PARMAN, ANA HERDIANA, DIKY, YUSUF, TOTO, IYAN', 'E 8049 Z', 'Dump Truck', 'JL. VETERAN S/D SIMPANG EMPAT PASAR DARURAT TAMKOT', 7, true, true, true, true, true, true, true, 'Siang'),
  (8, 'NANO ROMANSYAH', 'NONO, YADI, PARMAN, ANA HERDIANA, DIKY, YUSUF, TOTO, IYAN', 'E 8049 Z', 'Dump Truck', 'PUSPA SILIWANGI', 7, true, true, true, true, true, true, true, null),

  -- NO 9: NORIS SUSANTO (E 8005 Z) - Dump Truck
  (9, 'NORIS SUSANTO', 'HERI SUHERI, ATENG, GUGUN GUNAWAN, IPAN', 'E 8005 Z', 'Dump Truck', 'JL. RE. MARTADINATA DARI SIMPANG 3 (JL. JUANDA) S/D POM BENSIN KERTAWANGUNAN, BTN CIJOHO DAN YOGYA, PERUM CIPORANG, PERUM GRIYA SARASI, PERUM BUMI KUNINGAN MAS, PERUM PLATINUM', 7, true, true, true, true, true, true, true, null),
  (9, 'NORIS SUSANTO', 'HERI SUHERI, ATENG, GUGUN GUNAWAN, IPAN', 'E 8005 Z', 'Dump Truck', 'KELURAHAN CIGINTUNG', 2, true, false, false, true, false, false, false, null),

  -- NO 10: MOMON A.R (E 8007 Z) - Dump Truck
  (10, 'MOMON A.R', 'SAHIDI, ENGKIM SUKIRMAN, FIRMAN, ALI', 'E 8007 Z', 'Dump Truck', 'JL. PRAMUKA DARI SIMPANG 3 LEMBUR SUKUN S/D SIMPANG 3 SMPN 1 KUNINGAN JL. RAMAJAKSA, BLOK SIDA PURNA DAN JALAN KELURAHAN WINDU HERANG', 7, true, true, true, true, true, true, true, null),
  (10, 'MOMON A.R', 'SAHIDI, ENGKIM SUKIRMAN, FIRMAN, ALI', 'E 8007 Z', 'Dump Truck', 'PERUM GRIYA SINDANG ASRI LEBAK WANGI', 2, true, false, false, true, false, false, false, null),
  (10, 'MOMON A.R', 'SAHIDI, ENGKIM SUKIRMAN, FIRMAN, ALI', 'E 8007 Z', 'Dump Truck', 'PERUM GRIYA CENDANA PAGUNDAN', 2, true, false, false, true, false, false, false, null),

  -- NO 11: INDRA (E 8014 Z) - Dump Truck
  (11, 'INDRA', 'JUBAIDI, DIDIN TOHIDIN, IIS ISMAYA, DEDI BACHTIAR', 'E 8014 Z', 'Dump Truck', 'JL. OTISTA, JL. DEWI SARTIKA, JL. EWANGGA DAN JL. SALAWATI', 7, true, true, true, true, true, true, true, null),
  (11, 'INDRA', 'JUBAIDI, DIDIN TOHIDIN, IIS ISMAYA, DEDI BACHTIAR', 'E 8014 Z', 'Dump Truck', 'DESA KEDUNG ARUM', 2, true, false, false, true, false, false, false, null),
  (11, 'INDRA', 'JUBAIDI, DIDIN TOHIDIN, IIS ISMAYA, DEDI BACHTIAR', 'E 8014 Z', 'Dump Truck', 'CIPORANG', 2, false, true, false, false, true, false, false, null),

  -- NO 12: NANA ARYANA (E 8015 Z) - Dump Truck
  (12, 'NANA ARYANA', 'AHMADI, ARIS, MAMAN, FADIL', 'E 8015 Z', 'Dump Truck', 'JL. RE. MARTADINATA DARI LAMPU MERAH CIJOHO S/D SIMPANG 3 CIJOHO, JL. JUANDA SIMPANG 3 CIJOHO S/D PASAR BARU TOKO OKI', 7, true, true, true, true, true, true, true, null),

  -- NO 13: EDI DARMADI (E 8019 Z) - Dump Truck
  (13, 'EDI DARMADI', 'UDIN, RUDI, NONO', 'E 8019 Z', 'Dump Truck', 'JL. PROVINSI MULAI PASAR KRAMAT MULYA S/D CARACAS (KOMPLEK PERHOTELAN), DESA CILIMUS, BTN SANGKANURIP (HOTEL SUTAN RAJA)', 7, true, true, true, true, true, true, true, null),
  (13, 'EDI DARMADI', 'UDIN, RUDI, NONO', 'E 8019 Z', 'Dump Truck', 'BTN SANGKANURIP (HOTEL SUTAN RAJA) - RUTE TAMBAHAN', 2, true, false, false, true, false, false, false, null),

  -- NO 14: SUARDI (E 8016 Z) - Dump Truck
  (14, 'SUARDI', 'WAWAN, KUSMAN, AAN TISNA, DEDE JUNAIDI', 'E 8016 Z', 'Dump Truck', 'JALAN KADUGEDE, CIPONDOK, JL. VETERAN (LAMPING) S/D PASAR DARURAT, JL. KEL. CIGADUNG', 7, true, true, true, true, true, true, true, null),
  (14, 'SUARDI', 'WAWAN, KUSMAN, AAN TISNA, DEDE JUNAIDI', 'E 8016 Z', 'Dump Truck', 'DESA BABATAN', 2, false, true, false, false, true, false, false, null),
  (14, 'SUARDI', 'WAWAN, KUSMAN, AAN TISNA, DEDE JUNAIDI', 'E 8016 Z', 'Dump Truck', 'KSM. LURAGUNG', 2, false, false, false, false, false, true, true, null),
  (14, 'SUARDI', 'WAWAN, KUSMAN, AAN TISNA, DEDE JUNAIDI', 'E 8016 Z', 'Dump Truck', 'ARUNIKA', 2, false, true, false, false, true, false, false, null),

  -- NO 15: DURAHIM (E 8017 Z) - Dump Truck
  (15, 'DURAHIM', 'ARIF, JUHADI, KUSNADI, AHMID', 'E 8017 Z', 'Dump Truck', 'JL. SYEH MAULANA AKBAR - AFIDIK - AHMAD YANI - EYANG WERI AWIRARANGAN - ARUJI - ARUJI KARANGASEM - KOMPLEK STADION - PANDAPA PARAMARTA - JL. ARUJI KARTAWINATA KRG ASEM', 7, true, true, true, true, true, true, true, null),
  (15, 'DURAHIM', 'ARIF, JUHADI, KUSNADI, AHMID', 'E 8017 Z', 'Dump Truck', 'DESA KARANG TAWANG', 2, false, true, false, false, false, true, false, null),

  -- NO 16: SALMON (E 8018 Z) - Dump Truck
  (16, 'SALMON', 'SARIPUDIN, HERI KUSAERI, ALDI RIVALDI, GILANG AHMADI', 'E 8018 Z', 'Dump Truck', 'KEL. KUNINGAN/CIPICUNG (PAGI)', 7, true, true, true, true, true, true, true, 'Pagi'),
  (16, 'SALMON', 'SARIPUDIN, HERI KUSAERI, ALDI RIVALDI, GILANG AHMADI', 'E 8018 Z', 'Dump Truck', 'BABAKAN CIGADUNG - LINGK. KEL. CIGUGUR', 2, false, false, true, false, false, true, false, null),
  (16, 'SALMON', 'SARIPUDIN, HERI KUSAERI, ALDI RIVALDI, GILANG AHMADI', 'E 8018 Z', 'Dump Truck', 'HOTEL PURNAMA MULYA CIGUGUR', 2, false, false, true, false, false, true, false, null),
  (16, 'SALMON', 'SARIPUDIN, HERI KUSAERI, ALDI RIVALDI, GILANG AHMADI', 'E 8018 Z', 'Dump Truck', 'RS. SEKAR KAMULYAN CIGUGUR', 2, false, false, true, false, false, true, false, null),
  (16, 'SALMON', 'SARIPUDIN, HERI KUSAERI, ALDI RIVALDI, GILANG AHMADI', 'E 8018 Z', 'Dump Truck', 'PERUM JANANURAGA', 2, false, true, false, false, true, false, false, null),
  (16, 'SALMON', 'SARIPUDIN, HERI KUSAERI, ALDI RIVALDI, GILANG AHMADI', 'E 8018 Z', 'Dump Truck', 'PASAR CILIMUS (SIANG)', 7, true, true, true, true, true, true, true, 'Siang'),
  (16, 'SALMON', 'SARIPUDIN, HERI KUSAERI, ALDI RIVALDI, GILANG AHMADI', 'E 8018 Z', 'Dump Truck', 'DESA CIKUBANGSARI', 2, true, false, false, true, false, false, false, null),
  (16, 'SALMON', 'SARIPUDIN, HERI KUSAERI, ALDI RIVALDI, GILANG AHMADI', 'E 8018 Z', 'Dump Truck', 'DESA CILAJA', 2, false, true, true, false, false, false, false, null),
  (16, 'SALMON', 'SARIPUDIN, HERI KUSAERI, ALDI RIVALDI, GILANG AHMADI', 'E 8018 Z', 'Dump Truck', 'DESA CILEULEUY', 2, true, false, false, true, false, false, false, null),

  -- NO 17: DEDE SANDRIYANTO (E 8022 Y) - Dump Truck
  (17, 'DEDE SANDRIYANTO', 'KENO, NONO ARYONO, HERI FITRIYANSAH, IMAN', 'E 8022 Y', 'Dump Truck', 'KEL. CIJOHO - TOSERBA FAJAR JLKSN - SMP JLKS - CINIRU JLKSNA (PAGI)', 7, true, true, true, true, true, true, true, 'Pagi'),
  (17, 'DEDE SANDRIYANTO', 'KENO, NONO ARYONO, HERI FITRIYANSAH, IMAN', 'E 8022 Y', 'Dump Truck', 'PERUM BUNGA LESTARI', 2, true, false, false, true, false, false, false, null),
  (17, 'DEDE SANDRIYANTO', 'KENO, NONO ARYONO, HERI FITRIYANSAH, IMAN', 'E 8022 Y', 'Dump Truck', 'PASAR DESA CIPUTAT (SIANG)', 7, true, true, true, true, true, true, true, 'Siang'),

  -- NO 18: AHMAD NURYANTO (E 8062 Z) - Dump Truck
  (18, 'AHMAD NURYANTO', 'TIMIN, ILHAM, IRWAN, AHMADI', 'E 8062 Z', 'Dump Truck', 'JALAN SINDANG AGUNG S/D ANCARAN', 7, true, true, true, true, true, true, true, null),
  (18, 'AHMAD NURYANTO', 'TIMIN, ILHAM, IRWAN, AHMADI', 'E 8062 Z', 'Dump Truck', 'RM. SAUNG GUNUNG', 3, true, false, false, true, false, true, false, null),
  (18, 'AHMAD NURYANTO', 'TIMIN, ILHAM, IRWAN, AHMADI', 'E 8062 Z', 'Dump Truck', 'RM. CIBIUK - PERUM KASTURI PERDANA', 2, true, false, false, true, false, false, false, null),
  (18, 'AHMAD NURYANTO', 'TIMIN, ILHAM, IRWAN, AHMADI', 'E 8062 Z', 'Dump Truck', 'AUTO 2000 - KUNINGAN MEGA BANGUNAN', 2, false, false, true, false, false, true, false, null),
  (18, 'AHMAD NURYANTO', 'TIMIN, ILHAM, IRWAN, AHMADI', 'E 8062 Z', 'Dump Truck', 'PERUM GRIYA NUANSA LESTARI', 1, false, false, true, false, false, false, false, null),
  (18, 'AHMAD NURYANTO', 'TIMIN, ILHAM, IRWAN, AHMADI', 'E 8062 Z', 'Dump Truck', 'PERUM ABDI NEGARA CIGINTUNG', 1, false, false, true, false, false, false, false, null),
  (18, 'AHMAD NURYANTO', 'TIMIN, ILHAM, IRWAN, AHMADI', 'E 8062 Z', 'Dump Truck', 'DESA GERBA', 2, true, false, false, false, true, false, false, null),
  (18, 'AHMAD NURYANTO', 'TIMIN, ILHAM, IRWAN, AHMADI', 'E 8062 Z', 'Dump Truck', 'HOTEL SANGKAN INDAH', 1, false, false, false, false, false, false, true, null),

  -- NO 19: DENI SARDENI (E 8006 Z) - Dump Truck
  (19, 'DENI SARDENI', 'ARI, IING', 'E 8006 Z', 'Dump Truck', 'JL. RAYA CIRENDANG - KELURAHAN CIRENDANG, JL. RAYA GUNUNG KELING', 7, true, true, true, true, true, true, true, null),
  (19, 'DENI SARDENI', 'ARI, IING', 'E 8006 Z', 'Dump Truck', 'RM. TERAS MAHAR', 2, true, false, false, true, false, false, false, null),
  (19, 'DENI SARDENI', 'ARI, IING', 'E 8006 Z', 'Dump Truck', 'DESA TARAJU, PUSKESMAS CIPICUNG', 3, false, false, true, false, false, true, true, null),
  (19, 'DENI SARDENI', 'ARI, IING', 'E 8006 Z', 'Dump Truck', 'DESA GANDASOLI', 3, true, false, false, true, false, true, false, null),
  (19, 'DENI SARDENI', 'ARI, IING', 'E 8006 Z', 'Dump Truck', 'DESA PAJAMBON', 2, false, true, false, false, false, true, false, null),
  (19, 'DENI SARDENI', 'ARI, IING', 'E 8006 Z', 'Dump Truck', 'DESA DUKUHLOR', 2, false, true, false, false, true, false, false, null),
  (19, 'DENI SARDENI', 'ARI, IING', 'E 8006 Z', 'Dump Truck', 'DESA CIBENTANG', 2, true, false, false, true, false, false, false, null),

  -- NO 20: YAYA (E 8035 Z) - Dump Truck
  (20, 'YAYA', 'SAHIK, ENDAY, UUS, KUSMADI', 'E 8035 Z', 'Dump Truck', 'JALUR JLN. WINDU HAJI S/D SUDIRMAN, KELURAHAN WINDUHAJI, PERUM BOJONG SERANG', 7, true, true, true, true, true, true, true, null),

  -- NO 21: DIDI OREG (E 8132 Z) - Dump Truck
  (21, 'DIDI OREG', 'IVAN, NANANG, IYAN, JUJU JUMHANA', 'E 8132 Z', 'Dump Truck', 'JL. CUT NYA DIEN - CIJOHO LANDEUH - KEL. WINDU SENGKAHAN', 7, true, true, true, true, true, true, true, null),
  (21, 'DIDI OREG', 'IVAN, NANANG, IYAN, JUJU JUMHANA', 'E 8132 Z', 'Dump Truck', 'DESA PADAREK', 2, false, true, false, true, false, false, false, null),

  -- NO 22: YUSUF (E 8131 Z) - Dump Truck
  (22, 'YUSUF', 'DIDI SAHDI, RAMA, DUDI, EDI', 'E 8131 Z', 'Dump Truck', 'PERUM GRIYA ALANA', 2, true, false, false, true, false, false, false, null),
  (22, 'YUSUF', 'DIDI SAHDI, RAMA, DUDI, EDI', 'E 8131 Z', 'Dump Truck', 'CIJOHO DAN JL. WIJAYA KUSUMA', 2, true, false, false, true, false, false, false, null),
  (22, 'YUSUF', 'DIDI SAHDI, RAMA, DUDI, EDI', 'E 8131 Z', 'Dump Truck', 'JALAN RE. MARTADINATA / DPRD ANCARAN', 7, true, true, true, true, true, true, true, null),
  (22, 'YUSUF', 'DIDI SAHDI, RAMA, DUDI, EDI', 'E 8131 Z', 'Dump Truck', 'KELURAHAN CIGADUNG, BABAKAN CIGADUNG', 2, false, true, false, false, false, true, false, null),
  (22, 'YUSUF', 'DIDI SAHDI, RAMA, DUDI, EDI', 'E 8131 Z', 'Dump Truck', 'MAN CIGUGUR', 1, false, false, false, false, false, false, true, null),
  (22, 'YUSUF', 'DIDI SAHDI, RAMA, DUDI, EDI', 'E 8131 Z', 'Dump Truck', 'PERUM TAMAN ANGGREK', 1, false, false, false, false, false, false, true, null),
  (22, 'YUSUF', 'DIDI SAHDI, RAMA, DUDI, EDI', 'E 8131 Z', 'Dump Truck', 'PERUM PESONA ANGGREK', 1, false, false, false, false, false, true, false, null),
  (22, 'YUSUF', 'DIDI SAHDI, RAMA, DUDI, EDI', 'E 8131 Z', 'Dump Truck', 'SMAN 1 CILIMUS - WISMA PEPABRI CILIMUS', 1, false, false, true, false, false, false, false, null),
  (22, 'YUSUF', 'DIDI SAHDI, RAMA, DUDI, EDI', 'E 8131 Z', 'Dump Truck', 'BABAKAN CIGADUNG (PAGI - SIANG)', 1, false, false, true, false, false, false, false, 'Pagi - Siang')
) as v(
  nomor_urut, pengemudi, pengangkut, plat_nomor, jenis_armada,
  lokasi, jml_per_minggu, senin, selasa, rabu, kamis, jumat, sabtu, minggu, keterangan
)
join public.armada a on a.plat_nomor = v.plat_nomor
on conflict (nomor_urut, plat_nomor, lokasi, tahun) do update
  set pengemudi = excluded.pengemudi,
      pengangkut = excluded.pengangkut,
      armada_id = excluded.armada_id,
      jenis_armada = excluded.jenis_armada,
      jml_per_minggu = excluded.jml_per_minggu,
      senin = excluded.senin,
      selasa = excluded.selasa,
      rabu = excluded.rabu,
      kamis = excluded.kamis,
      jumat = excluded.jumat,
      sabtu = excluded.sabtu,
      minggu = excluded.minggu,
      keterangan = excluded.keterangan;
