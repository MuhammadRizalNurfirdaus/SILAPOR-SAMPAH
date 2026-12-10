begin;

do $$
declare
  tps_id uuid;
  tps_lain_id uuid;
  nama_tps text := 'Uji TPS ' || gen_random_uuid();
  nilai_kecamatan text;
begin
  insert into public.tps (nama, alamat)
    values (nama_tps, 'Alamat uji')
    returning id, kecamatan into tps_id, nilai_kecamatan;

  if nilai_kecamatan is distinct from '' then
    raise exception 'TPS baru harus dapat disimpan tanpa kecamatan';
  end if;

  update public.tps set alamat = 'Alamat diperbarui' where id = tps_id;
  if not exists (select 1 from public.tps where id = tps_id and alamat = 'Alamat diperbarui') then
    raise exception 'TPS tanpa kecamatan harus tetap bisa diubah';
  end if;

  update public.tps set kecamatan = 'Kuningan' where id = tps_id;
  update public.tps set alamat = 'Alamat baru' where id = tps_id;
  if not exists (select 1 from public.tps where id = tps_id and kecamatan = 'Kuningan') then
    raise exception 'Mengubah TPS harus mempertahankan metadata lama';
  end if;

  begin
    insert into public.tps (nama) values (lower(nama_tps));
    raise exception 'Nama TPS duplikat harus ditolak walaupun kecamatan berbeda';
  exception when unique_violation then
    null;
  end;

  insert into public.tps (nama) values (nama_tps || ' lain') returning id into tps_lain_id;
  begin
    update public.tps set nama = lower(nama_tps) where id = tps_lain_id;
    raise exception 'Ubah nama TPS menjadi duplikat harus ditolak';
  exception when unique_violation then
    null;
  end;

  if not (select relrowsecurity from pg_class where oid = 'public.tps'::regclass) then
    raise exception 'RLS TPS wajib aktif';
  end if;
end;
$$;

rollback;
