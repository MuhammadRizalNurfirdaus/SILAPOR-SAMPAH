alter table public.lokasi_armada
  add column accuracy_m double precision
    check (accuracy_m is null or accuracy_m between 0 and 35),
  add column speed_mps double precision
    check (speed_mps is null or speed_mps between 0 and 36.111111111111114),
  add column altitude_m double precision;
