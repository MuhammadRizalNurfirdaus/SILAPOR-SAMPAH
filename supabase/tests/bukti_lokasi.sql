-- =====================================================================
-- TES REGRESI: bukti_pengangkutan - satu foto per lokasi
-- Migrasi diuji: supabase/migrations/20261205080817_bukti_satu_foto_per_lokasi.sql
--
-- Jalankan pada DB LOCAL (superuser postgres) SETELAH migrasi diterapkan:
--   PowerShell:
--     Get-Content -Raw supabase\tests\bukti_lokasi.sql |
--       docker exec -i supabase_db_silapor-sampah psql -U postgres -d postgres -v ON_ERROR_STOP=1 -f -
--   bash:
--     docker exec -i supabase_db_silapor-sampah psql -U postgres -d postgres -v ON_ERROR_STOP=1 -f - \
--       < supabase/tests/bukti_lokasi.sql
--
-- Catatan:
-- * Satu transaksi: diawali begin, diakhiri rollback. Tidak ada drop/
--   truncate/reset tabel; DDL pada kasus RLS-2 (disable trigger) bersifat
--   transaksional dan langsung diaktifkan kembali.
-- * Fixture memakai UUID prefix 7e57cafe- (tes) dan data dummy tanpa PII.
-- * Urutan penting PostgreSQL: BEFORE trigger -> RLS WITH CHECK -> unique
--   index. Trigger validasi_lokasi_bukti bersifat security invoker, jadi
--   pembacaan perjalanan/profiles/jadwal ikut terfilter RLS pemanggil.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- Fixtures (superuser: lewati RLS)
-- ---------------------------------------------------------------------
insert into auth.users (id, email, aud, role, encrypted_password, created_at, updated_at, raw_app_meta_data) values
  ('7e57cafe-0001-4000-8000-00000000000a', 'tes.sopir.a@contoh.test', 'authenticated', 'authenticated',
   'bukan-kata-sandi-asli', now(), now(), '{"provider":"email","providers":["email"]}'::jsonb),
  ('7e57cafe-0002-4000-8000-00000000000b', 'tes.sopir.b@contoh.test', 'authenticated', 'authenticated',
   'bukan-kata-sandi-asli', now(), now(), '{"provider":"email","providers":["email"]}'::jsonb);

insert into public.profiles (id, username, nama_lengkap, role, is_active) values
  ('7e57cafe-0001-4000-8000-00000000000a', 'tes.sopir.a', 'Tes Sopir A', 'sopir', true),
  ('7e57cafe-0002-4000-8000-00000000000b', 'tes.sopir.b', 'Tes Sopir B', 'sopir', true);

insert into public.armada (id, plat_nomor, jenis, status) values
  ('7e57cafe-0011-4000-8000-000000000001', 'T 9091 TA', 'Arm Roll', 'garasi'),
  ('7e57cafe-0012-4000-8000-000000000002', 'T 9092 TB', 'Arm Roll', 'garasi');

insert into public.tps (id, nama, kecamatan) values
  ('7e57cafe-0021-4000-8000-000000000001', 'Tes Lokasi Sah',   'Tes Kecamatan'),
  ('7e57cafe-0021-4000-8000-000000000002', 'Tes Lokasi Kedua', 'Tes Kecamatan'),
  ('7e57cafe-0021-4000-8000-000000000003', 'Tes Lokasi Beda',  'Tes Kecamatan');

-- Jadwal: tahun berjalan, semua hari true, kecuali baris uji "no-hari".
insert into public.jadwal_pengangkutan
  (nomor_urut, pengemudi, armada_id, plat_nomor, jenis_armada, lokasi, jml_per_minggu,
   senin, selasa, rabu, kamis, jumat, sabtu, minggu, keterangan, tahun)
values
  -- sah untuk sopir A + armada 1
  (990001, 'Tes Sopir A', '7e57cafe-0011-4000-8000-000000000001', 'T 9091 TA', 'Arm Roll',
   'Tes Lokasi Sah', 1, true, true, true, true, true, true, true, 'Pagi',
   extract(year from now() at time zone 'Asia/Jakarta')::int),
  (990002, 'Tes Sopir A', '7e57cafe-0011-4000-8000-000000000001', 'T 9091 TA', 'Arm Roll',
   'Tes Lokasi Kedua', 1, true, true, true, true, true, true, true, 'Pagi',
   extract(year from now() at time zone 'Asia/Jakarta')::int),
  -- negatif: jadwal sopir lain (sopir B + armada 2)
  (990003, 'Tes Sopir B', '7e57cafe-0012-4000-8000-000000000002', 'T 9092 TB', 'Arm Roll',
   'Tes Salah Sopir', 1, true, true, true, true, true, true, true, 'Pagi',
   extract(year from now() at time zone 'Asia/Jakarta')::int),
  -- negatif: sopir A tetapi armada lain
  (990004, 'Tes Sopir A', '7e57cafe-0012-4000-8000-000000000002', 'T 9092 TB', 'Arm Roll',
   'Tes Salah Armada', 1, true, true, true, true, true, true, true, 'Pagi',
   extract(year from now() at time zone 'Asia/Jakarta')::int),
  -- negatif: tahun lalu
  (990005, 'Tes Sopir A', '7e57cafe-0011-4000-8000-000000000001', 'T 9091 TA', 'Arm Roll',
   'Tes Salah Tahun', 1, true, true, true, true, true, true, true, 'Pagi',
   extract(year from now() at time zone 'Asia/Jakarta')::int - 1),
  -- negatif: tidak ada satu pun hari aktif
  (990006, 'Tes Sopir A', '7e57cafe-0011-4000-8000-000000000001', 'T 9091 TA', 'Arm Roll',
   'Tes Salah Hari', 1, false, false, false, false, false, false, false, 'Pagi',
   extract(year from now() at time zone 'Asia/Jakarta')::int);

-- Perjalanan aktif sopir A (armada 1)
insert into public.perjalanan (id, armada_id, sopir_id, status) values
  ('7e57cafe-0031-4000-8000-000000000001', '7e57cafe-0011-4000-8000-000000000001',
   '7e57cafe-0001-4000-8000-00000000000a', 'berjalan');

-- ---------------------------------------------------------------------
-- A. Kasus sah sebagai sopir A (role authenticated + jwt sub = sopir A)
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '7e57cafe-0001-4000-8000-00000000000a', true);

-- A1: insert lokasi sah sukses dan ternormalisasi ke nama jadwal
do $$
declare
  v_id     uuid;
  v_lokasi text;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama, tps_id)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/a1.jpg', '  Tes Lokasi Sah ',
            '7e57cafe-0021-4000-8000-000000000001')
    returning id into v_id;
  exception when others then
    raise exception 'A1: insert seharusnya sukses, malah %: %', sqlstate, sqlerrm;
  end;

  select lokasi_nama into v_lokasi from public.bukti_pengangkutan where id = v_id;
  if v_lokasi is distinct from 'Tes Lokasi Sah' then
    raise exception 'A1: lokasi_nama harus ternormalisasi "Tes Lokasi Sah", dapat %',
      coalesce(v_lokasi, '<null>');
  end if;
end $$;

-- A2: lokasi berbeda pada perjalanan yang sama tetap boleh
do $$
declare
  v_id     uuid;
  v_lokasi text;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama, tps_id)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/a2.jpg', 'Tes Lokasi Kedua',
            '7e57cafe-0021-4000-8000-000000000002')
    returning id into v_id;
  exception when others then
    raise exception 'A2: insert lokasi berbeda seharusnya sukses, malah %: %', sqlstate, sqlerrm;
  end;

  select lokasi_nama into v_lokasi from public.bukti_pengangkutan where id = v_id;
  if v_lokasi is distinct from 'Tes Lokasi Kedua' then
    raise exception 'A2: lokasi_nama harus "Tes Lokasi Kedua", dapat %', coalesce(v_lokasi, '<null>');
  end if;
end $$;

-- A3: duplikat dengan whitespace + beda huruf -> unique_violation 23505
do $$
declare
  v_ditolak boolean := false;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama, tps_id)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/a3.jpg', '  tes lokasi sah  ',
            '7e57cafe-0021-4000-8000-000000000001');
  exception
    when unique_violation then
      v_ditolak := true;
    when others then
      raise exception 'A3: diharapkan 23505, dapat %: %', sqlstate, sqlerrm;
  end;
  if not v_ditolak then
    raise exception 'A3: duplikat "Tes Lokasi Sah" seharusnya ditolak (23505) tapi sukses';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- B. Kasus negatif -> check_violation 23514 (sopir A, perjalanan aktif)
-- ---------------------------------------------------------------------

-- B1: lokasi tidak terjadwal sama sekali
do $$
declare
  v_ditolak boolean := false;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/b1.jpg', 'Tes Tak Terjadwal');
  exception
    when check_violation then v_ditolak := true;
    when others then raise exception 'B1: diharapkan 23514, dapat %: %', sqlstate, sqlerrm;
  end;
  if not v_ditolak then
    raise exception 'B1: lokasi tak terjadwal seharusnya ditolak (23514) tapi sukses';
  end if;
end $$;

-- B2: lokasi milik jadwal sopir lain
do $$
declare
  v_ditolak boolean := false;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/b2.jpg', 'Tes Salah Sopir');
  exception
    when check_violation then v_ditolak := true;
    when others then raise exception 'B2: diharapkan 23514, dapat %: %', sqlstate, sqlerrm;
  end;
  if not v_ditolak then
    raise exception 'B2: jadwal sopir lain seharusnya ditolak (23514) tapi sukses';
  end if;
end $$;

-- B3: jadwal sopir A tetapi armada lain
do $$
declare
  v_ditolak boolean := false;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/b3.jpg', 'Tes Salah Armada');
  exception
    when check_violation then v_ditolak := true;
    when others then raise exception 'B3: diharapkan 23514, dapat %: %', sqlstate, sqlerrm;
  end;
  if not v_ditolak then
    raise exception 'B3: armada lain seharusnya ditolak (23514) tapi sukses';
  end if;
end $$;

-- B4: jadwal tahun lalu
do $$
declare
  v_ditolak boolean := false;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/b4.jpg', 'Tes Salah Tahun');
  exception
    when check_violation then v_ditolak := true;
    when others then raise exception 'B4: diharapkan 23514, dapat %: %', sqlstate, sqlerrm;
  end;
  if not v_ditolak then
    raise exception 'B4: tahun lain seharusnya ditolak (23514) tapi sukses';
  end if;
end $$;

-- B5: hari libur (tidak ada satu pun hari aktif)
do $$
declare
  v_ditolak boolean := false;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/b5.jpg', 'Tes Salah Hari');
  exception
    when check_violation then v_ditolak := true;
    when others then raise exception 'B5: diharapkan 23514, dapat %: %', sqlstate, sqlerrm;
  end;
  if not v_ditolak then
    raise exception 'B5: hari libur seharusnya ditolak (23514) tapi sukses';
  end if;
end $$;

-- B6: lokasi sah tetapi tps_id tidak sesuai nama lokasi jadwal
do $$
declare
  v_ditolak boolean := false;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama, tps_id)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/b6.jpg', 'Tes Lokasi Sah',
            '7e57cafe-0021-4000-8000-000000000003');
  exception
    when check_violation then v_ditolak := true;
    when others then raise exception 'B6: diharapkan 23514, dapat %: %', sqlstate, sqlerrm;
  end;
  if not v_ditolak then
    raise exception 'B6: tps_id tidak sesuai jadwal seharusnya ditolak (23514) tapi sukses';
  end if;
end $$;

-- B7: lokasi kosong (tanpa lokasi_nama maupun keterangan [Lokasi: ...])
do $$
declare
  v_ditolak boolean := false;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/b7.jpg');
  exception
    when check_violation then v_ditolak := true;
    when others then raise exception 'B7: diharapkan 23514, dapat %: %', sqlstate, sqlerrm;
  end;
  if not v_ditolak then
    raise exception 'B7: lokasi kosong seharusnya ditolak (23514) tapi sukses';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- C. RLS: sopir B mencoba insert ke perjalanan sopir A
-- Baris dibuat VALID untuk sopir A (lokasi terjadwal + tps sesuai) sehingga
-- penolakan hanya bisa berasal dari lapisan keamanan, bukan dari validasi
-- lokasi yang gagal karena input tidak cocok.
-- ---------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '7e57cafe-0002-4000-8000-00000000000b', true);

-- C1: jalur produksi (trigger aktif). Trigger security invoker tak melihat
-- perjalanan sopir A (RLS perjalanan milik pemanggil), sehingga bisa menembak
-- 23514 lebih dulu; kegagalan 42501 juga diterima bila urutan evaluasi
-- berbeda. Yang dipastikan: insert DITOLAK.
do $$
declare
  v_ditolak boolean := false;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama, tps_id)
    values ('7e57cafe-0031-4000-8000-000000000001',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/c1.jpg', 'Tes Lokasi Sah',
            '7e57cafe-0021-4000-8000-000000000001');
  exception
    when check_violation or insufficient_privilege then
      v_ditolak := true;
    when others then
      raise exception 'C1: diharapkan 23514/42501, dapat %: %', sqlstate, sqlerrm;
  end;
  if not v_ditolak then
    raise exception 'C1: sopir lain berhasil insert ke perjalanan orang lain';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- D. TPS yang sama boleh dipakai pada perjalanan berikutnya
-- (selesaikan perjalanan 1, lalu buat perjalanan 2)
-- ---------------------------------------------------------------------
reset role;

update public.perjalanan
   set status = 'selesai', selesai_at = now()
 where id = '7e57cafe-0031-4000-8000-000000000001';

insert into public.perjalanan (id, armada_id, sopir_id, status) values
  ('7e57cafe-0031-4000-8000-000000000002', '7e57cafe-0011-4000-8000-000000000001',
   '7e57cafe-0001-4000-8000-00000000000a', 'berjalan');

set local role authenticated;
select set_config('request.jwt.claim.sub', '7e57cafe-0001-4000-8000-00000000000a', true);

do $$
declare
  v_id     uuid;
  v_lokasi text;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama, tps_id)
    values ('7e57cafe-0031-4000-8000-000000000002',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/d1.jpg', 'Tes Lokasi Sah',
            '7e57cafe-0021-4000-8000-000000000001')
    returning id into v_id;
  exception when others then
    raise exception 'D1: lokasi sama pada perjalanan berikutnya seharusnya sukses, malah %: %',
      sqlstate, sqlerrm;
  end;

  select lokasi_nama into v_lokasi from public.bukti_pengangkutan where id = v_id;
  if v_lokasi is distinct from 'Tes Lokasi Sah' then
    raise exception 'D1: lokasi_nama harus "Tes Lokasi Sah", dapat %', coalesce(v_lokasi, '<null>');
  end if;
end $$;

-- ---------------------------------------------------------------------
-- E. RLS murni: isolasi dari trigger supaya tidak menutupi kegagalan policy.
-- Dengan trigger dimatikan, satu-satunya penghalang adalah WITH CHECK policy
-- bukti_insert_sopir -> insufficient_privilege 42501.
-- ---------------------------------------------------------------------
reset role;
alter table public.bukti_pengangkutan disable trigger bukti_validasi_lokasi;

set local role authenticated;
select set_config('request.jwt.claim.sub', '7e57cafe-0002-4000-8000-00000000000b', true);

do $$
declare
  v_ditolak boolean := false;
begin
  begin
    insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama, tps_id)
    values ('7e57cafe-0031-4000-8000-000000000002',
            '7e57cafe-0001-4000-8000-00000000000a',
            'tes/bukti/e1.jpg', 'Tes Lokasi Sah',
            '7e57cafe-0021-4000-8000-000000000001');
  exception
    when insufficient_privilege then
      v_ditolak := true;
    when others then
      raise exception 'E1: diharapkan 42501, dapat %: %', sqlstate, sqlerrm;
  end;
  if not v_ditolak then
    raise exception 'E1: sopir lain lolos policy RLS insert bukti_pengangkutan';
  end if;
end $$;

reset role;
alter table public.bukti_pengangkutan enable trigger bukti_validasi_lokasi;

-- ---------------------------------------------------------------------
-- Ringkasan (harus 3 baris bukti: A1, A2, D1)
-- ---------------------------------------------------------------------
do $$
declare
  v_bukti int;
begin
  select count(*) into v_bukti
  from public.bukti_pengangkutan
  where perjalanan_id in ('7e57cafe-0031-4000-8000-000000000001',
                          '7e57cafe-0031-4000-8000-000000000002');
  if v_bukti <> 3 then
    raise exception 'Ringkasan: diharapkan 3 baris bukti, dapat %', v_bukti;
  end if;
end $$;

select 'SEMUA KASUS LULUS' as hasil,
       (select count(*) from public.bukti_pengangkutan
         where perjalanan_id in ('7e57cafe-0031-4000-8000-000000000001',
                                 '7e57cafe-0031-4000-8000-000000000002')) as total_bukti_tes;

rollback;
