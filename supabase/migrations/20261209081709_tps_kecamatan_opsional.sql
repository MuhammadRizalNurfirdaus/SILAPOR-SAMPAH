alter table public.tps
  alter column kecamatan set default '',
  drop constraint tps_kecamatan_check,
  add constraint tps_kecamatan_check
    check (kecamatan = '' or char_length(kecamatan) between 2 and 100);
