-- Simpan referensi bukti foto terverifikasi pada respon_aduan saat aduan diselesaikan
alter table public.respon_aduan
  add column if not exists bukti_id uuid references public.bukti_pengangkutan(id) on delete set null,
  add column if not exists foto_path text;
