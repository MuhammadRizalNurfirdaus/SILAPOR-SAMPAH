\set ON_ERROR_STOP on
begin;
insert into auth.users (id,email,aud,role) values
 ('7e57fafa-1000-4000-8000-000000000001','laporan.kabid@contoh.test','authenticated','authenticated'),
 ('7e57fafa-1000-4000-8000-000000000002','laporan.sopir@contoh.test','authenticated','authenticated'),
 ('7e57fafa-1000-4000-8000-000000000003','laporan.lain@contoh.test','authenticated','authenticated');
insert into public.profiles(id,username,nama_lengkap,role) values
 ('7e57fafa-1000-4000-8000-000000000001','laporan.kabid','Kabid Uji','kabid'),
 ('7e57fafa-1000-4000-8000-000000000002','laporan.sopir','Sopir Sama','sopir'),
 ('7e57fafa-1000-4000-8000-000000000003','laporan.lain','Sopir Sama','sopir');
insert into public.armada(id,plat_nomor,jenis) values
 ('7e57fafa-1100-4000-8000-000000000001','T 9085 LP','Arm Roll'),
 ('7e57fafa-1100-4000-8000-000000000002','T 9086 LP','Arm Roll');
insert into public.sopir(id,nama,profile_id,armada_id) values
 ('7e57fafa-1150-4000-8000-000000000001','Sopir Sama','7e57fafa-1000-4000-8000-000000000002','7e57fafa-1100-4000-8000-000000000001');
insert into public.jadwal_pengangkutan(nomor_urut,pengemudi,pengangkut,plat_nomor,jenis_armada,lokasi,sopir_id,armada_id,keterangan,tahun,senin,selasa,rabu,kamis,jumat,sabtu,minggu) values
 (901,'Sopir Sama','Kru TPS A','T 9085 LP','Arm Roll','TPS A','7e57fafa-1150-4000-8000-000000000001','7e57fafa-1100-4000-8000-000000000001','Pagi',2026,true,true,true,true,true,true,true);
insert into public.perjalanan(id,armada_id,sopir_id,status) values
 ('7e57fafa-1200-4000-8000-000000000001','7e57fafa-1100-4000-8000-000000000001','7e57fafa-1000-4000-8000-000000000002','berjalan');
alter table public.bukti_pengangkutan disable trigger bukti_validasi_lokasi;
insert into public.bukti_pengangkutan(id,perjalanan_id,sopir_id,foto_path,lokasi_nama,status_validasi,created_at)
select ('7e57fafa-1300-4000-8000-'||lpad(n::text,12,'0'))::uuid,'7e57fafa-1200-4000-8000-000000000001'::uuid,
 '7e57fafa-1000-4000-8000-000000000002'::uuid,'uji-laporan/'||n||'.jpg',case n when 1 then 'TPS A' when 2 then 'TPS Menunggu' when 3 then 'TPS Ditolak' else 'TPS AB' end,
 case n when 2 then 'menunggu' when 3 then 'tidak_valid' else 'valid' end,'2026-12-12 23:59:59+07'::timestamptz
from generate_series(1,4)n;
alter table public.bukti_pengangkutan enable trigger bukti_validasi_lokasi;
create function pg_temp.payload(p_id integer,p_bukti integer default 1) returns jsonb language sql as $$
 select jsonb_build_object('id','7e57fafa-1400-4000-8000-'||lpad(p_id::text,12,'0'),
 'tanggal_operasional','2026-12-16 08:00+07','armada_id','7e57fafa-1100-4000-8000-000000000001',
 'sopir_id','7e57fafa-1000-4000-8000-000000000002','personil','Sopir Sama','lokasi','TPS A','biaya_bbm',150000,
 'bukti_id','7e57fafa-1300-4000-8000-'||lpad(p_bukti::text,12,'0'));
$$;
create function pg_temp.tolak(p_payload jsonb) returns void language plpgsql as $$
begin
 begin perform public.simpan_laporan_operasional_batch(p_payload);
 exception when check_violation or invalid_parameter_value or unique_violation then return; end;
 raise exception 'Pasangan bukti/penugasan salah harus ditolak';
end; $$;
set local role authenticated;
set local request.jwt.claim.sub='7e57fafa-1000-4000-8000-000000000001';
-- Menunggu tidak boleh otomatis menjadi Valid melalui input laporan.
select pg_temp.tolak(jsonb_build_array(pg_temp.payload(2,2)));
select pg_temp.tolak(jsonb_build_array(pg_temp.payload(3,3)));
select pg_temp.tolak(jsonb_build_array(pg_temp.payload(4,4)));
select pg_temp.tolak(jsonb_build_array(pg_temp.payload(5)||'{"sopir_id":"7e57fafa-1000-4000-8000-000000000003"}'::jsonb));
select pg_temp.tolak(jsonb_build_array(pg_temp.payload(6)||'{"armada_id":"7e57fafa-1100-4000-8000-000000000002"}'::jsonb));
select public.simpan_laporan_operasional_batch(jsonb_build_array(pg_temp.payload(1)));
select public.simpan_laporan_operasional_batch(jsonb_build_array(pg_temp.payload(1)));
select pg_temp.tolak(jsonb_build_array(pg_temp.payload(7)));
do $$ begin
 if not exists(select 1 from public.laporan_operasional where id='7e57fafa-1400-4000-8000-000000000001'
   and sopir_id='7e57fafa-1000-4000-8000-000000000002' and pengangkut='Kru TPS A'
   and tanggal_operasional='2026-12-12 23:59:59+07' and biaya_bbm=150000) then
   raise exception 'Identitas sopir, snapshot kru, waktu aktual dan BBM harus tepat'; end if;
 if (select count(*) from public.laporan_operasional where id::text like '7e57fafa-1400-%')<>1 then
   raise exception 'Retry/foto sama tidak boleh menggandakan BBM'; end if;
 if (select status_validasi from public.bukti_pengangkutan where id='7e57fafa-1300-4000-8000-000000000002')<>'menunggu' then
   raise exception 'Status Menunggu harus tetap'; end if;
end; $$;
-- Klien terautentikasi langsung tidak boleh melewati validasi melalui INSERT biasa.
do $$ begin
 begin
  insert into public.laporan_operasional(id,armada_id,personil,lokasi,biaya_bbm,bukti_id,sopir_id)
  values('7e57fafa-1400-4000-8000-000000000008','7e57fafa-1100-4000-8000-000000000001','Sopir Sama','TPS A',0,
   '7e57fafa-1300-4000-8000-000000000004','7e57fafa-1000-4000-8000-000000000002');
 exception when check_violation then return; end;
 raise exception 'INSERT langsung TPS A dengan foto TPS AB harus ditolak';
end; $$;
-- UPDATE langsung tetap menjaga tanggal bukti dan snapshot kru pertama.
update public.laporan_operasional
set tanggal_operasional='2026-01-01 00:00+07', pengangkut='Kru Palsu'
where id='7e57fafa-1400-4000-8000-000000000001';
do $$ begin
 if not exists(select 1 from public.laporan_operasional where id='7e57fafa-1400-4000-8000-000000000001'
   and tanggal_operasional='2026-12-12 23:59:59+07' and pengangkut='Kru TPS A') then
   raise exception 'UPDATE langsung tidak boleh memalsukan tanggal atau snapshot kru'; end if;
end; $$;
reset role;
update public.profiles set nama_lengkap='Sopir Unik' where id='7e57fafa-1000-4000-8000-000000000002';
update public.jadwal_pengangkutan set sopir_id=null,pengemudi=' SOPIR UNIK ',lokasi='TPS AB',pengangkut='Kru Jadwal Lama'
where nomor_urut=901;
set local role authenticated;
select public.simpan_laporan_operasional_batch(jsonb_build_array(pg_temp.payload(9,4)||'{"lokasi":"TPS AB"}'::jsonb));
do $$ begin
 if (select pengangkut from public.laporan_operasional where id='7e57fafa-1400-4000-8000-000000000009')
   is distinct from 'Kru Jadwal Lama' then
   raise exception 'Nama unik pada jadwal lama harus menyimpan kru sesuai TPS dan armada'; end if;
end; $$;
reset role;
insert into public.tps(id,nama) values
 ('7e57fafa-1500-4000-8000-000000000001','TPS Identitas A'),
 ('7e57fafa-1500-4000-8000-000000000002','TPS Identitas B');
update public.jadwal_pengangkutan
set lokasi='TPS Identitas A',tps_id='7e57fafa-1500-4000-8000-000000000001'
where nomor_urut=901;
-- Mengubah nama lokasi dari form Admin juga harus memindahkan relasi TPS.
update public.jadwal_pengangkutan set lokasi='TPS Identitas B' where nomor_urut=901;
do $$ begin
 if (select tps_id from public.jadwal_pengangkutan where nomor_urut=901)
   is distinct from '7e57fafa-1500-4000-8000-000000000002'::uuid then
   raise exception 'Perubahan lokasi jadwal harus memperbarui identitas TPS'; end if;
end; $$;
update public.jadwal_pengangkutan set lokasi='Lokasi tanpa master' where nomor_urut=901;
do $$ begin
 if (select tps_id from public.jadwal_pengangkutan where nomor_urut=901) is not null then
   raise exception 'Lokasi tanpa master tidak boleh mempertahankan ID TPS sebelumnya'; end if;
end; $$;
insert into public.jadwal_pengangkutan(nomor_urut,pengemudi,plat_nomor,jenis_armada,lokasi,keterangan,tahun,senin)
 values (902,'Sopir Unik','T 9085 LP','Arm Roll','TPS Identitas A','Pagi',2026,true);
do $$ begin
 if (select tps_id from public.jadwal_pengangkutan where nomor_urut=902)
   is distinct from '7e57fafa-1500-4000-8000-000000000001'::uuid then
   raise exception 'Penambahan jadwal harus menyimpan ID master TPS'; end if;
end; $$;
rollback;
\echo 'PASS: laporan hanya memakai bukti Valid, sopir/armada/TPS tepat, snapshot kru dan retry aman'
