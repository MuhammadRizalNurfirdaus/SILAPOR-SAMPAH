begin;

insert into auth.users (id, email) values
  ('d0000000-0000-4000-8000-000000000001', 'jadwal-uji-a@silapor.local'),
  ('d0000000-0000-4000-8000-000000000002', 'jadwal-uji-b@silapor.local'),
  ('d0000000-0000-4000-8000-000000000003', 'jadwal-uji-admin@silapor.local');
insert into public.profiles (id, username, nama_lengkap, role) values
  ('d0000000-0000-4000-8000-000000000001', 'jadwal.uji.a', 'Nama Sama', 'sopir'),
  ('d0000000-0000-4000-8000-000000000002', 'jadwal.uji.b', 'Nama Sama', 'sopir'),
  ('d0000000-0000-4000-8000-000000000003', 'jadwal.uji.admin', 'Admin Uji', 'admin');
insert into public.armada (id, plat_nomor, jenis) values
  ('d1000000-0000-4000-8000-000000000001', 'E 9911 UJI', 'Dump Truck');
insert into public.sopir (id, nama, profile_id, armada_id) values
  ('d2000000-0000-4000-8000-000000000001', 'Nama Master Berbeda', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001'),
  ('d2000000-0000-4000-8000-000000000002', 'Nama Sama', 'd0000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000001');
insert into public.jadwal_pengangkutan
  (nomor_urut, pengemudi, sopir_id, armada_id, plat_nomor, jenis_armada, lokasi, senin, kamis, keterangan, tahun)
values
  (9991, 'Nama Snapshot Berbeda', 'd2000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'E 9911 UJI', 'Dump Truck', 'TPS Uji A', true, true, 'Pagi', 2026),
  (9992, 'Nama Sama', 'd2000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000001', 'E 9911 UJI', 'Dump Truck', 'TPS Uji B', true, true, 'Siang', 2026),
  (9993, 'Nama Sama', null, null, 'E 9911 UJI', 'Dump Truck', 'TPS Belum Ditautkan', true, true, 'Pagi', 2026);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000001', true);
do $$ begin
  if (select array_agg(lokasi order by lokasi) from public.jadwal_pengangkutan) is distinct from array['TPS Uji A'] then
    raise exception 'Sopir A harus hanya melihat jadwal akun A meskipun nama berbeda/sama';
  end if;
  if (select count(*) from public.sopir) <> 1 then raise exception 'Master sopir lain bocor'; end if;
end $$;

select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000002', true);
do $$ begin
  if (select array_agg(lokasi order by lokasi) from public.jadwal_pengangkutan) is distinct from array['TPS Uji B'] then
    raise exception 'Sopir B harus hanya melihat jadwal akun B';
  end if;
end $$;

reset role;
update public.profiles set nama_lengkap='Nama Akun Berubah' where id='d0000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000001', true);
do $$ begin
  if (select count(*) from public.jadwal_pengangkutan) <> 1 then raise exception 'Rename akun menghilangkan jadwal'; end if;
end $$;

reset role;
update public.sopir set is_active=false where id='d2000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
  if exists(select 1 from public.jadwal_pengangkutan) then raise exception 'Master sopir nonaktif masih mendapat jadwal'; end if;
end $$;

reset role;
update public.profiles set is_active=false where id='d0000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000002', true);
do $$ begin
  if exists(select 1 from public.jadwal_pengangkutan) then raise exception 'Akun nonaktif masih mendapat jadwal'; end if;
end $$;

select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000003', true);
do $$ begin
  if (select count(*) from public.jadwal_pengangkutan where nomor_urut between 9991 and 9993) <> 3 then
    raise exception 'Admin harus tetap dapat mengelola semua jadwal';
  end if;
end $$;

reset role;
do $$ begin
  if exists(select 1 from pg_policies where schemaname='public' and tablename in ('sopir','jadwal_pengangkutan') and roles && array['anon','public']::name[]) then
    raise exception 'Anon tidak boleh memperoleh policy jadwal atau sopir';
  end if;
  begin
    insert into public.sopir (nama, profile_id) values ('Duplikat Akun', 'd0000000-0000-4000-8000-000000000001');
    raise exception 'Satu akun tidak boleh terhubung ke dua master sopir';
  exception when unique_violation then null;
  end;
end $$;

rollback;
