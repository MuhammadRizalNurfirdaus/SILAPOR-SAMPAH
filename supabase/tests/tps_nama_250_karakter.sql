begin;

do $$
declare
  tps_id uuid;
  awalan text := gen_random_uuid()::text;
begin
  insert into public.tps (nama) values (rpad(awalan, 250, 'A')) returning id into tps_id;
  update public.tps set nama = rpad(awalan, 250, 'B') where id = tps_id;
  if not exists (select 1 from public.tps where id = tps_id and char_length(nama) = 250) then
    raise exception 'Nama TPS 250 karakter harus diterima saat ditambah dan diubah';
  end if;

  begin
    insert into public.tps (nama) values (repeat('A', 251));
    raise exception 'Nama TPS dengan 251 karakter harus ditolak saat ditambahkan';
  exception when check_violation then
    null;
  end;

  begin
    update public.tps set nama = repeat('B', 251) where id = tps_id;
    raise exception 'Nama TPS dengan 251 karakter harus ditolak saat diubah';
  exception when check_violation then
    null;
  end;
end;
$$;

rollback;
