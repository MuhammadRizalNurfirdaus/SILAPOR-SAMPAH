alter table public.tps
  drop constraint tps_nama_check,
  add constraint tps_nama_check check (char_length(nama) between 2 and 250);
