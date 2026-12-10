begin;

do $$
declare
  v_id uuid;
  v_container boolean;
  v_nama text := 'Uji Container ' || gen_random_uuid()::text;
begin
  insert into public.tps (nama) values (v_nama)
    returning id, is_container into v_id, v_container;
  if v_container is distinct from false then
    raise exception 'TPS tanpa pilihan Container harus bernilai false';
  end if;

  update public.tps set is_container = true where id = v_id
    returning is_container into v_container;
  if v_container is distinct from true then
    raise exception 'Pilihan Container harus tersimpan';
  end if;

  update public.tps set is_container = false where id = v_id
    returning is_container into v_container;
  if v_container is distinct from false then
    raise exception 'Centang Container harus dapat dibatalkan';
  end if;

  begin
    update public.tps set is_container = null where id = v_id;
    raise exception 'Container null seharusnya ditolak';
  exception when not_null_violation then null;
  end;

  if not (select relrowsecurity from pg_class where oid = 'public.tps'::regclass) then
    raise exception 'RLS TPS harus tetap aktif';
  end if;
  if exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'tps'
      and (roles @> array['anon']::name[] or roles @> array['public']::name[])
  ) then
    raise exception 'Anon tidak boleh memiliki policy TPS';
  end if;
end;
$$;

rollback;
