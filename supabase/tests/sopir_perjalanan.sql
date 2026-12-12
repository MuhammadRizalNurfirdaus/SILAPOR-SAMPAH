begin;

-- Clock fixture stays inside this rollback; the production RPC has no client clock input.
create temp table rpc_clock_source as
select pg_get_functiondef(fn) as definition from unnest(array[
  'public.mulai_perjalanan(uuid)'::regprocedure,
  'public.akhiri_perjalanan(uuid,text)'::regprocedure,
  'public.validasi_lokasi_bukti()'::regprocedure]) fn;
create function pg_temp.jam(waktu timestamptz) returns void language plpgsql as $$
declare sumber record;
begin
  for sumber in select definition from rpc_clock_source
  loop
    execute replace(sumber.definition, 'now()', format('timestamptz %L', waktu));
  end loop;
end $$;
select pg_temp.jam('2026-12-12 08:00:00+07');
alter table public.perjalanan alter column mulai_at set default timestamptz '2026-12-12 08:00:00+07';

insert into auth.users (id, email) values
  ('e0000000-0000-4000-8000-000000000001', 'trip.uji.a@silapor.local'),
  ('e0000000-0000-4000-8000-000000000002', 'trip.uji.b@silapor.local'),
  ('e0000000-0000-4000-8000-000000000003', 'trip.uji.admin@silapor.local');
insert into public.profiles (id, username, nama_lengkap, role) values
  ('e0000000-0000-4000-8000-000000000001', 'trip.uji.a', 'Sopir Uji A', 'sopir'),
  ('e0000000-0000-4000-8000-000000000002', 'trip.uji.b', 'Sopir Uji B', 'sopir'),
  ('e0000000-0000-4000-8000-000000000003', 'trip.uji.admin', 'Admin Uji', 'admin');
insert into public.armada (id, plat_nomor, jenis) values
  ('e1000000-0000-4000-8000-000000000001', 'E 9981 UJI', 'Dump Truck'),
  ('e1000000-0000-4000-8000-000000000002', 'E 9982 UJI', 'Dump Truck');
insert into public.sopir (id, nama, profile_id, armada_id) values
  ('e2000000-0000-4000-8000-000000000001', 'Master Uji A', 'e0000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001');
insert into public.jadwal_pengangkutan
  (id, nomor_urut, pengemudi, sopir_id, armada_id, plat_nomor, jenis_armada, lokasi, sabtu, keterangan, tahun)
values
  ('e3000000-0000-4000-8000-000000000001', 9981, 'Snapshot Nama Lama', 'e2000000-0000-4000-8000-000000000001',
    'e1000000-0000-4000-8000-000000000001', 'E 9981 UJI', 'Dump Truck', 'TPS Regresi Perjalanan', true, 'Pagi', 2026);

create function pg_temp.tolak(perintah text, pesan text) returns void language plpgsql as $$
begin
  begin
    execute perintah;
  exception when others then
    if position(pesan in sqlerrm) = 0 then raise; end if;
    return;
  end;
  raise exception 'Operasi semestinya ditolak: %', perintah;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000001', true);
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000002')$q$, 'jadwal');

-- Account identity, active master, year, day, session, and fleet status all gate the RPC itself.
reset role;
update public.sopir set is_active = false where id = 'e2000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'jadwal');
reset role;
update public.sopir set is_active = true where id = 'e2000000-0000-4000-8000-000000000001';
update public.jadwal_pengangkutan set tahun = 2025 where id = 'e3000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'jadwal');
reset role;
update public.jadwal_pengangkutan set tahun = 2026, sabtu = false where id = 'e3000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'jadwal');
reset role;
update public.jadwal_pengangkutan set sabtu = true, keterangan = 'Siang' where id = 'e3000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'sesi');
reset role;
update public.jadwal_pengangkutan set sesi_2 = 'Pagi' where id = 'e3000000-0000-4000-8000-000000000001';
update public.armada set status = 'perawatan' where id = 'e1000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'tersedia');
reset role;
update public.armada set status = 'garasi' where id = 'e1000000-0000-4000-8000-000000000001';

-- Exact WIB boundaries: two sessions cover 06:00 up to (but excluding) 16:00.
select pg_temp.jam('2026-12-12 05:59:59+07');
set local role authenticated;
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'sesi');
reset role;
select pg_temp.jam('2026-12-12 16:00:00+07');
set local role authenticated;
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'sesi');
reset role;
select pg_temp.jam('2026-12-12 06:00:00+07');
savepoint batas;
set local role authenticated;
select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001');
rollback to batas;
select pg_temp.jam('2026-12-12 10:59:59+07');
savepoint batas;
set local role authenticated;
select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001');
rollback to batas;
select pg_temp.jam('2026-12-12 11:00:00+07');
savepoint batas;
set local role authenticated;
select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001');
rollback to batas;
select pg_temp.jam('2026-12-12 15:59:59+07');
savepoint batas;
set local role authenticated;
select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001');
rollback to batas;
select pg_temp.jam('2026-12-12 08:00:00+07');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000002', true);
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'jadwal');
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000003', true);
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'sopir');
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000001', true);
select set_config('test.trip', public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')::text, true);
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'tersedia');
select pg_temp.tolak($q$select public.akhiri_perjalanan(current_setting('test.trip')::uuid)$q$, 'foto');

insert into public.bukti_pengangkutan (perjalanan_id, sopir_id, foto_path, lokasi_nama)
values (current_setting('test.trip')::uuid, auth.uid(), 'regresi/tidak-diunggah.jpg', 'TPS Regresi Perjalanan');
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000002', true);
select pg_temp.tolak($q$select public.akhiri_perjalanan(current_setting('test.trip')::uuid)$q$, 'tidak ditemukan');
reset role;
update public.profiles set is_active = false where id = 'e0000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000001', true);
select pg_temp.tolak($q$select public.akhiri_perjalanan(current_setting('test.trip')::uuid)$q$, 'sopir');
reset role;
update public.profiles set is_active = true, role = 'kabid' where id = 'e0000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.tolak($q$select public.akhiri_perjalanan(current_setting('test.trip')::uuid)$q$, 'sopir');
reset role;
update public.profiles set role = 'sopir' where id = 'e0000000-0000-4000-8000-000000000001';
set local role authenticated;
select public.akhiri_perjalanan(current_setting('test.trip')::uuid, 'Selesai sesuai jadwal');
do $$ begin
  if not exists (select 1 from public.perjalanan where id = current_setting('test.trip')::uuid
    and status = 'selesai' and ringkasan = 'Selesai sesuai jadwal' and selesai_at is not null) then
    raise exception 'Perjalanan gagal diselesaikan';
  end if;
  if (select status from public.armada where id = 'e1000000-0000-4000-8000-000000000001') <> 'garasi' then
    raise exception 'Armada tidak kembali ke garasi';
  end if;
end $$;
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'selesai');
select pg_temp.tolak($q$select public.akhiri_perjalanan(current_setting('test.trip')::uuid)$q$, 'tidak ditemukan');

reset role;
-- Changing the assigned fleet must not make a completed TPS look unfinished.
update public.jadwal_pengangkutan set armada_id = 'e1000000-0000-4000-8000-000000000002'
where id = 'e3000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000002')$q$, 'selesai');
reset role;
update public.jadwal_pengangkutan set armada_id = 'e1000000-0000-4000-8000-000000000001'
where id = 'e3000000-0000-4000-8000-000000000001';
update public.bukti_pengangkutan set lokasi_nama = null, keterangan = '[Lokasi:  tps regresi perjalanan  ] Bukti lama'
where perjalanan_id = current_setting('test.trip')::uuid;
set local role authenticated;
select pg_temp.tolak($q$select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001')$q$, 'selesai');
reset role;
-- Evidence from yesterday does not complete today's schedule.
update public.perjalanan set mulai_at = '2026-12-11 23:59:59+07' where id = current_setting('test.trip')::uuid;
savepoint kemarin;
set local role authenticated;
select public.mulai_perjalanan('e1000000-0000-4000-8000-000000000001');
rollback to kemarin;

do $$ begin
  if has_function_privilege('anon', 'public.mulai_perjalanan(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.akhiri_perjalanan(uuid,text)', 'EXECUTE') then
    raise exception 'Anon masih bisa memanggil RPC perjalanan';
  end if;
end $$;
rollback;
