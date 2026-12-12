-- Mutasi perjalanan tetap melalui RPC karena tabel perjalanan tidak memberi izin tulis kepada sopir.
create or replace function public.mulai_perjalanan(p_armada_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_sopir uuid := auth.uid();
  v_status public.armada_status;
  v_id uuid;
  v_wib timestamp := now() at time zone 'Asia/Jakarta';
  v_sesi text;
  v_jadwal public.jadwal_pengangkutan[];
begin
  -- Serialisasi permintaan satu akun; constraint unik tetap melindungi satu perjalanan aktif.
  perform 1 from public.profiles
  where id = v_sopir and role = 'sopir' and is_active for update;
  if not found then
    raise exception 'Hanya sopir aktif yang dapat memulai perjalanan' using errcode = '42501';
  end if;

  select status into v_status from public.armada
  where id = p_armada_id and is_active for update;
  if v_status is null then raise exception 'Armada tidak ditemukan'; end if;
  if v_status <> 'garasi' then
    raise exception 'Armada tidak tersedia (status: %)', v_status;
  end if;

  select array_agg(j) into v_jadwal
  from public.jadwal_pengangkutan j
  join public.sopir s on s.id = j.sopir_id and s.profile_id = v_sopir and s.is_active
  where j.armada_id = p_armada_id
    and j.tahun = extract(year from v_wib)::integer
    and case extract(isodow from v_wib)::integer
      when 1 then j.senin when 2 then j.selasa when 3 then j.rabu
      when 4 then j.kamis when 5 then j.jumat when 6 then j.sabtu else j.minggu end;
  if v_jadwal is null then
    raise exception 'Anda tidak memiliki jadwal pengangkutan untuk armada ini hari ini.';
  end if;

  v_sesi := case
    when v_wib::time >= time '06:00' and v_wib::time < time '11:00' then 'Pagi'
    when v_wib::time >= time '11:00' and v_wib::time < time '16:00' then 'Siang'
    else null end;
  if v_sesi is null or not exists (
    select 1 from unnest(v_jadwal) j
    where j.keterangan = v_sesi or j.sesi_2 = v_sesi
      or (coalesce(j.keterangan, '') not in ('Pagi', 'Siang')
        and coalesce(j.sesi_2, '') not in ('Pagi', 'Siang'))
  ) then
    raise exception 'Jadwal Anda tidak aktif pada sesi ini. Jam operasional: Pagi 06.00–11.00 WIB, Siang 11.00–16.00 WIB.';
  end if;

  if not exists (
    select 1 from unnest(v_jadwal) j where not exists (
      select 1 from public.perjalanan p
      join public.bukti_pengangkutan b on b.perjalanan_id = p.id
      where p.sopir_id = v_sopir
        and p.mulai_at >= (v_wib::date::timestamp at time zone 'Asia/Jakarta')
        and p.mulai_at < ((v_wib::date + 1)::timestamp at time zone 'Asia/Jakarta')
        and lower(btrim(coalesce(nullif(btrim(b.lokasi_nama), ''),
          substring(b.keterangan from '^\[Lokasi: ([^]]+)\]')))) = lower(btrim(j.lokasi))
    )
  ) then
    raise exception 'Semua TPS pada jadwal hari ini sudah selesai. Tidak dapat memulai perjalanan kembali.';
  end if;

  insert into public.perjalanan (armada_id, sopir_id)
  values (p_armada_id, v_sopir) returning id into v_id;
  update public.armada set status = 'beroperasi' where id = p_armada_id;
  return v_id;
end $$;

create or replace function public.akhiri_perjalanan(p_perjalanan_id uuid, p_ringkasan text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_sopir uuid := auth.uid();
  v_armada uuid;
begin
  perform 1 from public.profiles
  where id = v_sopir and role = 'sopir' and is_active for update;
  if not found then
    raise exception 'Hanya sopir aktif yang dapat mengakhiri perjalanan' using errcode = '42501';
  end if;

  select armada_id into v_armada from public.perjalanan
  where id = p_perjalanan_id and sopir_id = v_sopir and status = 'berjalan';
  if v_armada is null then raise exception 'Perjalanan aktif tidak ditemukan'; end if;

  -- Urutan lock sama dengan mulai: akun, armada, lalu perjalanan.
  perform 1 from public.armada where id = v_armada for update;
  perform 1 from public.perjalanan
  where id = p_perjalanan_id and sopir_id = v_sopir and status = 'berjalan' for update;
  if not found then raise exception 'Perjalanan aktif tidak ditemukan'; end if;
  if not exists (select 1 from public.bukti_pengangkutan where perjalanan_id = p_perjalanan_id) then
    raise exception 'Unggah minimal satu foto bukti sebelum mengakhiri perjalanan';
  end if;

  update public.perjalanan set status = 'selesai', selesai_at = now(), ringkasan = p_ringkasan
  where id = p_perjalanan_id;
  update public.armada set status = 'garasi' where id = v_armada;
end $$;

revoke all on function public.mulai_perjalanan(uuid) from public, anon;
revoke all on function public.akhiri_perjalanan(uuid, text) from public, anon;
grant execute on function public.mulai_perjalanan(uuid) to authenticated;
grant execute on function public.akhiri_perjalanan(uuid, text) to authenticated;

notify pgrst, 'reload schema';
