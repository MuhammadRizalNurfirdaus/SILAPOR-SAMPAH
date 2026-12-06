-- =====================================================================
-- SILAPOR SAMPAH — Tambah kolom lokasi_nama di bukti_pengangkutan
-- Jalankan di Supabase SQL Editor
-- =====================================================================

alter table public.bukti_pengangkutan
  add column if not exists lokasi_nama text;

-- Backfill lokasi_nama dari format [Lokasi: ...] pada kolom keterangan yang sudah ada
update public.bukti_pengangkutan
set lokasi_nama = trim((regexp_match(keterangan, '\[Lokasi:\s*([^\]]+)\]', 'i'))[1])
where lokasi_nama is null
  and keterangan ~* '\[Lokasi:\s*[^\]]+\]';

-- Segarkan schema cache PostgREST Supabase
notify pgrst, 'reload schema';
