-- =====================================================================
-- SILAPOR SAMPAH — Relasi Foto Bukti Sopir & Verifikasi Kabid
-- =====================================================================

alter table public.laporan_operasional
  add column if not exists bukti_id uuid references public.bukti_pengangkutan(id) on delete set null;

create index if not exists idx_laporan_operasional_bukti
  on public.laporan_operasional (bukti_id);
