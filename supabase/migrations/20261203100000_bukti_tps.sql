alter table public.bukti_pengangkutan
  add column tps_id uuid references public.tps (id) on delete set null;

create index bukti_pengangkutan_tps_id_idx on public.bukti_pengangkutan (tps_id);
