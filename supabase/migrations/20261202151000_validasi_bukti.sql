-- =====================================================================
-- SILAPOR SAMPAH — Validasi Bukti Pengangkutan (Valid / Tidak Valid)
-- =====================================================================

alter table public.bukti_pengangkutan
  add column if not exists status_validasi text not null default 'menunggu'
    check (status_validasi in ('menunggu', 'valid', 'tidak_valid')),
  add column if not exists catatan_validasi text
    check (catatan_validasi is null or char_length(catatan_validasi) <= 300),
  add column if not exists diverifikasi_oleh uuid references public.profiles(id),
  add column if not exists diverifikasi_at timestamptz;

create index if not exists idx_bukti_status_validasi
  on public.bukti_pengangkutan (status_validasi, created_at desc);

create policy bukti_update_staff
  on public.bukti_pengangkutan for update to authenticated
  using (public.is_kabid_or_admin())
  with check (public.is_kabid_or_admin());
