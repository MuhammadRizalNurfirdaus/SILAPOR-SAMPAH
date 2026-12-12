-- Satu permintaan menyimpan seluruh lokasi dan memverifikasi bukti dalam satu transaksi.
alter table public.laporan_operasional
  drop constraint laporan_operasional_lokasi_check,
  add constraint laporan_operasional_lokasi_check
    check (char_length(btrim(lokasi)) between 2 and 1500);

create or replace function public.simpan_laporan_operasional_batch(p_laporan jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_item record;
  v_existing public.laporan_operasional%rowtype;
  v_status text;
  v_updated uuid;
begin
  if v_user is null or not public.is_kabid_or_admin() then
    raise exception 'Hanya Kabid dan Admin aktif yang dapat menyimpan laporan.' using errcode = '42501';
  end if;
  if p_laporan is null or jsonb_typeof(p_laporan) <> 'array' then
    raise exception 'Daftar lokasi laporan tidak valid.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_laporan) not between 1 and 500 then
    raise exception 'Jumlah lokasi laporan harus antara 1 dan 500.' using errcode = '22023';
  end if;
  if (select count(distinct item->>'id') from jsonb_array_elements(p_laporan) item)
      <> jsonb_array_length(p_laporan) then
    raise exception 'ID permintaan laporan wajib diisi dan tidak boleh berulang.' using errcode = '22023';
  end if;

  -- Urutan kunci tetap mencegah dua retry batch saling menunggu silang.
  for v_item in select item->>'id' as id from jsonb_array_elements(p_laporan) item order by item->>'id'
  loop
    perform pg_advisory_xact_lock(hashtextextended(v_item.id, 0));
  end loop;
  perform 1 from public.bukti_pengangkutan b
    where b.id in (select (item->>'bukti_id')::uuid from jsonb_array_elements(p_laporan) item)
    order by b.id for update;

  for v_item in
    select * from jsonb_to_recordset(p_laporan) as x(
      id uuid, tanggal_operasional timestamptz, armada_id uuid, personil text,
      lokasi text, biaya_bbm numeric, bukti_id uuid, catatan text
    ) order by id
  loop
    if v_item.id is null or v_item.tanggal_operasional is null
      or not isfinite(v_item.tanggal_operasional) or v_item.armada_id is null
      or v_item.personil is null or char_length(btrim(v_item.personil)) not between 2 and 300
      or v_item.lokasi is null or char_length(btrim(v_item.lokasi)) not between 2 and 1500
      or v_item.biaya_bbm is null or v_item.biaya_bbm not between 0 and 100000000
      or v_item.biaya_bbm <> trunc(v_item.biaya_bbm)
      or char_length(v_item.catatan) > 500 then
      raise exception 'Data laporan operasional tidak valid.' using errcode = '22023';
    end if;

    select * into v_existing from public.laporan_operasional
      where id = v_item.id for update;
    if found then
      if row(v_existing.tanggal_operasional, v_existing.armada_id, v_existing.personil,
          v_existing.lokasi, v_existing.biaya_bbm, v_existing.bukti_id,
          v_existing.catatan, v_existing.dibuat_oleh)
        is distinct from row(v_item.tanggal_operasional, v_item.armada_id, v_item.personil,
          v_item.lokasi, v_item.biaya_bbm::bigint, v_item.bukti_id, v_item.catatan, v_user) then
        raise exception 'ID permintaan sudah dipakai untuk laporan berbeda.' using errcode = '22023';
      end if;
      continue;
    end if;

    if v_item.bukti_id is not null then
      select status_validasi into v_status from public.bukti_pengangkutan
        where id = v_item.bukti_id for update;
      if not found or v_status = 'tidak_valid' then
        raise exception 'Foto bukti tidak ditemukan atau dinyatakan tidak valid.' using errcode = '22023';
      end if;
      if v_status = 'menunggu' then
        update public.bukti_pengangkutan
          set status_validasi = 'valid', diverifikasi_oleh = v_user, diverifikasi_at = now()
          where id = v_item.bukti_id and status_validasi = 'menunggu'
          returning id into v_updated;
        if not found then
          raise exception 'Foto bukti tidak dapat diverifikasi.' using errcode = '42501';
        end if;
      end if;
    end if;

    insert into public.laporan_operasional (
      id, tanggal_operasional, armada_id, personil, lokasi, biaya_bbm, bukti_id, catatan, dibuat_oleh
    ) values (
      v_item.id, v_item.tanggal_operasional, v_item.armada_id, v_item.personil,
      v_item.lokasi, v_item.biaya_bbm::bigint, v_item.bukti_id, v_item.catatan, v_user
    );
  end loop;
  return jsonb_array_length(p_laporan);
end;
$$;

revoke all on function public.simpan_laporan_operasional_batch(jsonb) from public, anon;
grant execute on function public.simpan_laporan_operasional_batch(jsonb) to authenticated;
