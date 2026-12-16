-- Regresi RPC laporan: jalankan hanya pada PostgreSQL lokal, setelah migrasi.
-- PowerShell: Get-Content -Raw supabase/tests/laporan_kabid_atomic.sql |
--   docker exec -i supabase_db_silapor-sampah psql -U postgres -d postgres -X -v ON_ERROR_STOP=1 -f -
-- Seluruh fixture, helper dan trigger kegagalan dibatalkan oleh ROLLBACK.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, aud, role) values
  ('7e57cafe-1000-4000-8000-000000000001', 'atomic.kabid@contoh.test', 'authenticated', 'authenticated'),
  ('7e57cafe-1000-4000-8000-000000000002', 'atomic.admin@contoh.test', 'authenticated', 'authenticated'),
  ('7e57cafe-1000-4000-8000-000000000003', 'atomic.sopir@contoh.test', 'authenticated', 'authenticated'),
  ('7e57cafe-1000-4000-8000-000000000004', 'atomic.nonaktif@contoh.test', 'authenticated', 'authenticated');

insert into public.profiles (id, username, nama_lengkap, role, is_active) values
  ('7e57cafe-1000-4000-8000-000000000001', 'atomic.kabid', 'Uji Kabid Atomik', 'kabid', true),
  ('7e57cafe-1000-4000-8000-000000000002', 'atomic.admin', 'Uji Admin Atomik', 'admin', true),
  ('7e57cafe-1000-4000-8000-000000000003', 'atomic.sopir', 'Uji Sopir Atomik', 'sopir', true),
  ('7e57cafe-1000-4000-8000-000000000004', 'atomic.nonaktif', 'Uji Kabid Nonaktif', 'kabid', false);

insert into public.armada (id, plat_nomor, jenis) values
  ('7e57cafe-1100-4000-8000-000000000001', 'T 9081 AT', 'Arm Roll'),
  ('7e57cafe-1100-4000-8000-000000000002', 'T 9082 AT', 'Arm Roll');

insert into public.perjalanan (id, armada_id, sopir_id, status) values
  ('7e57cafe-1200-4000-8000-000000000001', '7e57cafe-1100-4000-8000-000000000001',
   '7e57cafe-1000-4000-8000-000000000003', 'berjalan');

-- Validasi jadwal saat INSERT bukti bukan lingkup RPC ini. Hanya trigger ini
-- dilewati untuk fixture; aktif kembali sebelum pemanggilan dengan auth/RLS asli.
alter table public.bukti_pengangkutan disable trigger bukti_validasi_lokasi;
insert into public.bukti_pengangkutan
  (id, perjalanan_id, sopir_id, foto_path, lokasi_nama, status_validasi,
   diverifikasi_oleh, diverifikasi_at, catatan_validasi)
select ('7e57cafe-1300-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  '7e57cafe-1200-4000-8000-000000000001'::uuid,
  '7e57cafe-1000-4000-8000-000000000003'::uuid,
  'uji-atomik/bukti-' || n || '.jpg', 'TPS Uji ' || n,
  case n when 2 then 'valid' when 3 then 'tidak_valid' else 'menunggu' end,
  case when n in (2, 3) then '7e57cafe-1000-4000-8000-000000000002'::uuid end,
  case when n in (2, 3) then '2026-12-01 00:00:00+00'::timestamptz end,
  case n when 2 then 'Valid sebelum batch' when 3 then 'Bukti ditolak' end
from generate_series(1, 5) n;
alter table public.bukti_pengangkutan enable trigger bukti_validasi_lokasi;

-- Helper hanya membuat input fixture; seluruh RPC tetap SECURITY INVOKER.
create function pg_temp.laporan(p_id integer, p_bukti integer default null)
returns jsonb language sql as $$
  select jsonb_build_object(
    'id', '7e57cafe-1400-4000-8000-' || lpad(p_id::text, 12, '0'),
    'tanggal_operasional', '2026-12-12 08:00:00+07'::timestamptz,
    'armada_id', '7e57cafe-1100-4000-8000-000000000001',
    'personil', 'Personil Uji', 'lokasi', 'TPS Uji ' || coalesce(p_bukti, p_id),
    'biaya_bbm', 0,
    'bukti_id', case when p_bukti is not null
      then '7e57cafe-1300-4000-8000-' || lpad(p_bukti::text, 12, '0') end,
    'catatan', 'Catatan uji');
$$;

create function pg_temp.harus_ditolak(p_payload jsonb, p_kasus text, p_state text default null)
returns void language plpgsql security invoker as $$
begin
  begin
    perform public.simpan_laporan_operasional_batch(p_payload);
  exception when others then
    if sqlstate in ('42883', '42P01', '42703')
      or (p_state is not null and sqlstate <> p_state) then
      raise exception '%: error tak terduga %: %', p_kasus, sqlstate, sqlerrm;
    end if;
    return;
  end;
  raise exception '%: seharusnya ditolak', p_kasus;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '7e57cafe-1000-4000-8000-000000000001';

-- RED pertama: panggil RPC sebenarnya, bukan sekadar memeriksa source/metadata.
do $$
begin
  if public.simpan_laporan_operasional_batch(jsonb_build_array(
    pg_temp.laporan(1, 1), pg_temp.laporan(2, 2))) is distinct from 2 then
    raise exception 'Kabid: harus mengembalikan jumlah dua laporan';
  end if;
  if (select count(*) from public.laporan_operasional
      where id in ('7e57cafe-1400-4000-8000-000000000001',
                   '7e57cafe-1400-4000-8000-000000000002')
        and dibuat_oleh = '7e57cafe-1000-4000-8000-000000000001') <> 2 then
    raise exception 'Kabid: dua laporan beserta pemiliknya harus tersimpan';
  end if;
  if not exists (select 1 from public.laporan_operasional
    where id = '7e57cafe-1400-4000-8000-000000000001'
      and tanggal_operasional = '2026-12-12 08:00:00+07'
      and armada_id = '7e57cafe-1100-4000-8000-000000000001'
      and personil = 'Personil Uji' and lokasi = 'TPS Uji 1' and biaya_bbm = 0
      and bukti_id = '7e57cafe-1300-4000-8000-000000000001' and catatan = 'Catatan uji') then
    raise exception 'Kabid: isi laporan harus sesuai seluruh payload';
  end if;
  if not exists (select 1 from public.bukti_pengangkutan
    where id = '7e57cafe-1300-4000-8000-000000000001'
      and status_validasi = 'valid' and diverifikasi_at is not null
      and diverifikasi_oleh = '7e57cafe-1000-4000-8000-000000000001') then
    raise exception 'Bukti menunggu harus menjadi valid oleh Kabid pemanggil';
  end if;
  if not exists (select 1 from public.bukti_pengangkutan
    where id = '7e57cafe-1300-4000-8000-000000000002'
      and status_validasi = 'valid' and catatan_validasi = 'Valid sebelum batch'
      and diverifikasi_oleh = '7e57cafe-1000-4000-8000-000000000002'
      and diverifikasi_at = '2026-12-01 00:00:00+00') then
    raise exception 'Bukti sudah valid harus mempertahankan metadata verifikasinya';
  end if;
end;
$$;

do $$
declare
  perubahan jsonb;
begin
  if public.simpan_laporan_operasional_batch(jsonb_build_array(
    pg_temp.laporan(1, 1), pg_temp.laporan(2, 2))) is distinct from 2 then
    raise exception 'Retry identik harus mengembalikan jumlah yang sama';
  end if;
  -- Setiap kolom payload harus ikut dibandingkan, dengan nilai alternatif sah.
  for perubahan in select * from (values
    ('{"tanggal_operasional":"2026-12-12T09:00:00+07:00"}'::jsonb),
    ('{"armada_id":"7e57cafe-1100-4000-8000-000000000002"}'::jsonb),
    ('{"personil":"Personil lain"}'::jsonb),
    ('{"lokasi":"TPS lain"}'::jsonb),
    ('{"biaya_bbm":1}'::jsonb),
    ('{"bukti_id":"7e57cafe-1300-4000-8000-000000000002"}'::jsonb),
    ('{"catatan":null}'::jsonb)
  ) as kasus(payload) loop
    perform pg_temp.harus_ditolak(jsonb_build_array(pg_temp.laporan(1, 1) || perubahan),
      'Reuse ID dengan payload berbeda: ' || perubahan::text);
  end loop;
  if (select count(*) from public.laporan_operasional
      where id::text like '7e57cafe-1400-%') <> 2 then
    raise exception 'Retry/payload berbeda tidak boleh menambah laporan';
  end if;
end;
$$;

set local request.jwt.claim.sub = '7e57cafe-1000-4000-8000-000000000002';
select pg_temp.harus_ditolak(jsonb_build_array(pg_temp.laporan(1, 1)), 'Reuse ID oleh creator berbeda');

-- Batas lokasi mengikuti validasi form: 1500 karakter. Batas BBM inklusif.
do $$
begin
  if public.simpan_laporan_operasional_batch(jsonb_build_array(
    pg_temp.laporan(90) || jsonb_build_object('lokasi', repeat('L', 1500), 'biaya_bbm', 100000000)))
    is distinct from 1 then
    raise exception 'Admin: lokasi 1500 karakter dan BBM maksimum harus diterima';
  end if;
  if not exists (select 1 from public.laporan_operasional
    where id = '7e57cafe-1400-4000-8000-000000000090'
      and dibuat_oleh = '7e57cafe-1000-4000-8000-000000000002'
      and char_length(lokasi) = 1500 and biaya_bbm = 100000000 and bukti_id is null) then
    raise exception 'Admin: laporan tanpa bukti harus tersimpan utuh';
  end if;
end;
$$;

set local request.jwt.claim.sub = '7e57cafe-1000-4000-8000-000000000001';
do $$
begin
  begin
    update public.bukti_pengangkutan
    set status_validasi = 'tidak_valid', catatan_validasi = 'Ditolak setelah simpan',
        diverifikasi_oleh = '7e57cafe-1000-4000-8000-000000000002',
        diverifikasi_at = '2026-12-02 00:00:00+00'
    where id = '7e57cafe-1300-4000-8000-000000000001';
    raise exception 'Keputusan final seharusnya tidak dapat dibalik';
  exception when check_violation then
    null;
  end;
  if public.simpan_laporan_operasional_batch(jsonb_build_array(
    pg_temp.laporan(1, 1), pg_temp.laporan(2, 2))) is distinct from 2 then
    raise exception 'Retry sesudah pembalikan ditolak harus tetap idempoten';
  end if;
  if not exists (select 1 from public.bukti_pengangkutan
    where id = '7e57cafe-1300-4000-8000-000000000001'
      and status_validasi = 'valid' and catatan_validasi is null
      and diverifikasi_oleh = '7e57cafe-1000-4000-8000-000000000001'
      and diverifikasi_at = now()) then
    raise exception 'Retry harus mempertahankan keputusan dan metadata verifikasi pertama';
  end if;
end;
$$;

-- Bukti hilang/ditolak pada baris kedua membatalkan seluruh batch.
select pg_temp.harus_ditolak(jsonb_build_array(pg_temp.laporan(3, 4), pg_temp.laporan(4, 3)), 'Bukti ditolak');
select pg_temp.harus_ditolak(jsonb_build_array(pg_temp.laporan(5, 4), pg_temp.laporan(6, 99)), 'Bukti hilang');

-- Kegagalan nyata di database sesudah baris pertama: trigger hanya hidup
-- dalam transaksi tes, tidak menggantikan RPC, auth, policy atau constraint.
reset role;
create function pg_temp.gagal_baris_kedua()
returns trigger language plpgsql as $$
begin
  if tg_table_name = 'laporan_operasional'
    and current_setting('test.laporan.gagal_insert', true) = 'on'
    and new.id = '7e57cafe-1400-4000-8000-000000000012' then
    raise exception using errcode = 'P7701', message = 'Uji kegagalan insert kedua';
  end if;
  if tg_table_name = 'bukti_pengangkutan'
    and new.id = '7e57cafe-1300-4000-8000-000000000005' then
    if current_setting('test.laporan.gagal_update', true) = 'on' then
      raise exception using errcode = 'P7702', message = 'Uji kegagalan update bukti kedua';
    elsif current_setting('test.laporan.gagal_update', true) = 'skip' then
      return null;
    end if;
  end if;
  return new;
end;
$$;
create trigger uji_gagal_insert_laporan before insert on public.laporan_operasional
  for each row execute function pg_temp.gagal_baris_kedua();
create trigger uji_gagal_update_bukti before update on public.bukti_pengangkutan
  for each row execute function pg_temp.gagal_baris_kedua();

set local role authenticated;
set local test.laporan.gagal_insert = 'on';
select pg_temp.harus_ditolak(jsonb_build_array(pg_temp.laporan(11, 4), pg_temp.laporan(12, 5)),
  'Insert kedua gagal', 'P7701');
set local test.laporan.gagal_insert = 'off';
set local test.laporan.gagal_update = 'on';
select pg_temp.harus_ditolak(jsonb_build_array(pg_temp.laporan(13, 4), pg_temp.laporan(14, 5)),
  'Update bukti kedua gagal', 'P7702');
set local test.laporan.gagal_update = 'skip';
select pg_temp.harus_ditolak(jsonb_build_array(pg_temp.laporan(15, 4), pg_temp.laporan(16, 5)),
  'UPDATE RETURNING kosong harus menggagalkan batch', '42501');
set local test.laporan.gagal_update = 'off';

do $$
begin
  if (select count(*) from public.laporan_operasional
      where id::text like '7e57cafe-1400-%') <> 3 then
    raise exception 'Batch gagal tidak boleh meninggalkan insert parsial';
  end if;
  if (select count(*) from public.bukti_pengangkutan
      where id in ('7e57cafe-1300-4000-8000-000000000004',
                   '7e57cafe-1300-4000-8000-000000000005')
        and status_validasi = 'menunggu' and diverifikasi_oleh is null
        and diverifikasi_at is null and catatan_validasi is null) <> 2 then
    raise exception 'Batch gagal tidak boleh meninggalkan update bukti parsial';
  end if;
end;
$$;

-- Tolak bentuk JSON, field wajib dan angka di luar kontrak di batas RPC.
do $$
declare
  kasus record;
  payload_501 jsonb;
begin
  for kasus in select * from (values
    ('SQL null', null::jsonb), ('JSON null', 'null'::jsonb),
    ('Objek', '{}'::jsonb), ('Array kosong', '[]'::jsonb), ('Baris null', '[null]'::jsonb),
    ('ID wajib', jsonb_build_array(pg_temp.laporan(80) - 'id')),
    ('ID tidak sah', jsonb_build_array(pg_temp.laporan(80) || '{"id":"tidak-sah"}'::jsonb)),
    ('Tanggal tidak sah', jsonb_build_array(pg_temp.laporan(80) || '{"tanggal_operasional":"tidak-sah"}'::jsonb)),
    ('Armada wajib', jsonb_build_array(pg_temp.laporan(80) - 'armada_id')),
    ('Personil kosong', jsonb_build_array(pg_temp.laporan(80) || '{"personil":" "}'::jsonb)),
    ('Lokasi terlalu panjang', jsonb_build_array(pg_temp.laporan(80) || jsonb_build_object('lokasi', repeat('L', 1501)))),
    ('BBM negatif', jsonb_build_array(pg_temp.laporan(80) || '{"biaya_bbm":-1}'::jsonb)),
    ('BBM berlebih', jsonb_build_array(pg_temp.laporan(80) || '{"biaya_bbm":100000001}'::jsonb)),
    ('BBM pecahan', jsonb_build_array(pg_temp.laporan(80) || '{"biaya_bbm":1.5}'::jsonb)),
    ('BBM wajib', jsonb_build_array(pg_temp.laporan(80) - 'biaya_bbm'))
  ) as masukan(nama, payload) loop
    perform pg_temp.harus_ditolak(kasus.payload, kasus.nama);
  end loop;
  select jsonb_agg(pg_temp.laporan(1000 + n) order by n) into payload_501
    from generate_series(1, 501) n;
  perform pg_temp.harus_ditolak(payload_501, '501 baris melebihi batas');
  if (select count(*) from public.laporan_operasional
      where id::text like '7e57cafe-1400-%') <> 3 then
    raise exception 'Input tidak sah tidak boleh meninggalkan laporan';
  end if;
  if public.simpan_laporan_operasional_batch(payload_501 - 500) is distinct from 500 then
    raise exception 'Batas 500 baris harus diterima';
  end if;
  if (select count(*) from public.laporan_operasional
      where id::text like '7e57cafe-1400-%') <> 503 then
    raise exception 'Batch 500 harus tersimpan seluruhnya';
  end if;
end;
$$;

-- Semua invoke menggunakan authenticated/anon: tidak memakai BYPASSRLS.
do $$
declare
  pengguna text;
begin
  foreach pengguna in array array['',
    '7e57cafe-1000-4000-8000-000000000003',
    '7e57cafe-1000-4000-8000-000000000004'] loop
    perform set_config('request.jwt.claim.sub', pengguna, true);
    perform pg_temp.harus_ditolak(jsonb_build_array(pg_temp.laporan(91)),
      'Tanpa sesi/sopir/kabid nonaktif: ' || pengguna, '42501');
  end loop;
end;
$$;

set local role anon;
set local request.jwt.claim.sub = '';
select pg_temp.harus_ditolak(jsonb_build_array(pg_temp.laporan(92)), 'Anon', '42501');

reset role;
do $$
begin
  if has_function_privilege('anon', 'public.simpan_laporan_operasional_batch(jsonb)', 'EXECUTE') then
    raise exception 'Anon tidak boleh mendapat EXECUTE langsung maupun melalui PUBLIC';
  end if;
  if not has_function_privilege('authenticated', 'public.simpan_laporan_operasional_batch(jsonb)', 'EXECUTE') then
    raise exception 'Authenticated harus dapat memanggil RPC';
  end if;
  if (select prosecdef from pg_proc
      where oid = 'public.simpan_laporan_operasional_batch(jsonb)'::regprocedure) then
    raise exception 'RPC harus SECURITY INVOKER agar RLS tetap berlaku';
  end if;
  if exists (select 1 from pg_class
    where oid in ('public.laporan_operasional'::regclass, 'public.bukti_pengangkutan'::regclass)
      and not relrowsecurity) then
    raise exception 'RLS laporan dan bukti harus tetap aktif';
  end if;
  if (select count(*) from public.laporan_operasional
      where id::text like '7e57cafe-1400-%') <> 503 then
    raise exception 'Pemanggil terlarang tidak boleh menyisipkan laporan';
  end if;
end;
$$;

rollback;
\echo 'PASS: laporan atomik, retry, rollback, batas input, dan otorisasi lokal'
