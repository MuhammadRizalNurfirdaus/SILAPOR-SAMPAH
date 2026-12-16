-- Regresi PostgreSQL lokal; jalankan dengan psql -X -v ON_ERROR_STOP=1 -f <file>.
-- Semua fixture dibatalkan oleh ROLLBACK.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, aud, role) values
  ('7e57bebe-1000-4000-8000-000000000001', 'final.kabid@contoh.test', 'authenticated', 'authenticated'),
  ('7e57bebe-1000-4000-8000-000000000002', 'final.sopir@contoh.test', 'authenticated', 'authenticated'),
  ('7e57bebe-1000-4000-8000-000000000003', 'final.admin@contoh.test', 'authenticated', 'authenticated');
insert into public.profiles (id, username, nama_lengkap, role) values
  ('7e57bebe-1000-4000-8000-000000000001', 'final.kabid', 'Uji Kabid', 'kabid'),
  ('7e57bebe-1000-4000-8000-000000000002', 'final.sopir', 'Uji Sopir', 'sopir'),
  ('7e57bebe-1000-4000-8000-000000000003', 'final.admin', 'Uji Admin', 'admin');
insert into public.armada (id, plat_nomor, jenis) values
  ('7e57bebe-1100-4000-8000-000000000001', 'T 9083 FA', 'Arm Roll');
insert into public.perjalanan (id, armada_id, sopir_id, status) values
  ('7e57bebe-1200-4000-8000-000000000001', '7e57bebe-1100-4000-8000-000000000001',
   '7e57bebe-1000-4000-8000-000000000002', 'berjalan');

-- Hanya aturan lokasi INSERT dilewati untuk fixture, seperti tes laporan atomik.
alter table public.bukti_pengangkutan disable trigger bukti_validasi_lokasi;
insert into public.bukti_pengangkutan
  (id, perjalanan_id, sopir_id, foto_path, lokasi_nama, status_validasi, catatan_validasi)
select ('7e57bebe-1300-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  '7e57bebe-1200-4000-8000-000000000001'::uuid,
  '7e57bebe-1000-4000-8000-000000000002'::uuid,
  'uji-final/bukti-' || n || '.jpg', 'TPS Final ' || n,
  case n when 3 then 'valid' when 4 then 'tidak_valid' else 'menunggu' end,
  case when n in (3, 4) then 'Keputusan lama' end
from generate_series(1, 4) n;
alter table public.bukti_pengangkutan enable trigger bukti_validasi_lokasi;

create function pg_temp.tolak_pembalikan(p_id uuid, p_status text)
returns void language plpgsql security invoker as $$
begin
  begin
    update public.bukti_pengangkutan set status_validasi = p_status where id = p_id;
  exception when check_violation then
    return;
  end;
  raise exception 'Status final % seharusnya tidak dapat diubah ke %', p_id, p_status;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '7e57bebe-1000-4000-8000-000000000001';
update public.bukti_pengangkutan
set status_validasi = 'valid', diverifikasi_oleh = auth.uid(), diverifikasi_at = now()
where id = '7e57bebe-1300-4000-8000-000000000001' and status_validasi = 'menunggu';
update public.bukti_pengangkutan
set status_validasi = 'tidak_valid', diverifikasi_oleh = auth.uid(), diverifikasi_at = now()
where id = '7e57bebe-1300-4000-8000-000000000002' and status_validasi = 'menunggu';

do $$
declare
  bukti record;
  tujuan text;
  petugas text;
begin
  if (select count(*) from public.bukti_pengangkutan
    where id::text like '7e57bebe-1300-%' and status_validasi = 'menunggu') <> 0 then
    raise exception 'Dua keputusan awal harus tersimpan';
  end if;
  foreach petugas in array array['7e57bebe-1000-4000-8000-000000000001',
    '7e57bebe-1000-4000-8000-000000000003'] loop
    perform set_config('request.jwt.claim.sub', petugas, true);
    for bukti in select id, status_validasi from public.bukti_pengangkutan
      where id::text like '7e57bebe-1300-%' loop
      foreach tujuan in array array['menunggu', 'valid', 'tidak_valid'] loop
        if tujuan <> bukti.status_validasi then
          perform pg_temp.tolak_pembalikan(bukti.id, tujuan);
        end if;
      end loop;
    end loop;
  end loop;

  -- UPDATE bersyarat kedua harus memengaruhi nol baris.
  update public.bukti_pengangkutan set status_validasi = 'tidak_valid'
    where id = '7e57bebe-1300-4000-8000-000000000001' and status_validasi = 'menunggu';
  if found then raise exception 'Keputusan kedua tidak boleh tersimpan'; end if;
end;
$$;

-- Status yang tidak berubah dan metadata lain tetap dapat diperbarui.
update public.bukti_pengangkutan
set status_validasi = status_validasi, keterangan = 'Metadata tetap dapat diperbarui'
where id::text like '7e57bebe-1300-%';
select public.simpan_laporan_operasional_batch(jsonb_build_array(jsonb_build_object(
  'id', '7e57bebe-1400-4000-8000-000000000001',
  'tanggal_operasional', '2026-12-16 08:00:00+07',
  'armada_id', '7e57bebe-1100-4000-8000-000000000001',
  'personil', 'Personil Uji', 'lokasi', 'TPS Final 3', 'biaya_bbm', 0,
  'bukti_id', '7e57bebe-1300-4000-8000-000000000003')));

do $$
begin
  if (select count(*) from public.bukti_pengangkutan
      where id::text like '7e57bebe-1300-%' and keterangan = 'Metadata tetap dapat diperbarui') <> 4
    or not exists (select 1 from public.bukti_pengangkutan
      where id = '7e57bebe-1300-4000-8000-000000000001' and status_validasi = 'valid')
    or not exists (select 1 from public.bukti_pengangkutan
      where id = '7e57bebe-1300-4000-8000-000000000002' and status_validasi = 'tidak_valid')
    or not exists (select 1 from public.bukti_pengangkutan
      where id = '7e57bebe-1300-4000-8000-000000000003'
        and status_validasi = 'valid' and catatan_validasi = 'Keputusan lama')
    or not exists (select 1 from public.bukti_pengangkutan
      where id = '7e57bebe-1300-4000-8000-000000000004' and status_validasi = 'tidak_valid') then
    raise exception 'Status final lama/baru dan metadata laporan harus dipertahankan';
  end if;
end;
$$;
reset role;
do $$
begin
  if has_function_privilege('anon', 'public.jaga_validasi_bukti_final()', 'EXECUTE')
    or (select prosecdef from pg_proc where oid = 'public.jaga_validasi_bukti_final()'::regprocedure)
    or not (select relrowsecurity from pg_class where oid = 'public.bukti_pengangkutan'::regclass) then
    raise exception 'Trigger harus invoker, tidak dapat dipanggil anon, dan mempertahankan RLS';
  end if;
end;
$$;
rollback;
\echo 'PASS: keputusan final lama/baru terkunci, UPDATE bersyarat dan metadata laporan tetap bekerja'
