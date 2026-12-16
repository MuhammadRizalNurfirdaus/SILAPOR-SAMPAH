alter table public.laporan_operasional
  add column sopir_id uuid references public.profiles(id),
  add column pengangkut text;
create index idx_laporan_sopir_tanggal on public.laporan_operasional(sopir_id, tanggal_operasional desc);
create index idx_laporan_bukti on public.laporan_operasional(bukti_id) where bukti_id is not null;

update public.laporan_operasional l set sopir_id = b.sopir_id
from public.bukti_pengangkutan b where b.id = l.bukti_id;
with unik as (
  select lower(btrim(nama_lengkap)) nama, min(id::text)::uuid id
  from public.profiles where role = 'sopir'
  group by lower(btrim(nama_lengkap)) having count(*) = 1
)
update public.laporan_operasional l set sopir_id = u.id
from unik u where l.sopir_id is null and lower(btrim(l.personil)) = u.nama;

create function public.validasi_laporan_bukti()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  v_bukti public.bukti_pengangkutan%rowtype;
  v_armada uuid;
  v_lokasi text;
  v_nama text;
begin
  if new.bukti_id is null then return new; end if;
  select * into v_bukti from public.bukti_pengangkutan where id = new.bukti_id for update;
  if not found or v_bukti.status_validasi <> 'valid' then
    raise exception 'Foto bukti harus sudah diverifikasi Valid.' using errcode = '23514';
  end if;
  select armada_id into v_armada from public.perjalanan where id = v_bukti.perjalanan_id;
  v_lokasi := coalesce(nullif(btrim(v_bukti.lokasi_nama), ''), substring(v_bukti.keterangan from '^\[Lokasi: ([^]]+)\]'));
  if new.armada_id is distinct from v_armada
    or (new.sopir_id is not null and new.sopir_id <> v_bukti.sopir_id)
    or nullif(lower(btrim(new.lokasi)), '') is distinct from nullif(lower(btrim(v_lokasi)), '')
    or nullif(v_lokasi, '') is null then
    raise exception 'Sopir, armada, dan TPS harus sesuai foto bukti.' using errcode = '23514';
  end if;
  if exists(select 1 from public.laporan_operasional where bukti_id = new.bukti_id and id <> new.id) then
    raise exception 'Foto bukti sudah dicatat dalam laporan lain.' using errcode = '23505';
  end if;
  select nama_lengkap into v_nama from public.profiles where id = v_bukti.sopir_id and role = 'sopir';
  new.sopir_id := v_bukti.sopir_id;
  new.personil := v_nama;
  new.lokasi := btrim(v_lokasi);
  new.tanggal_operasional := v_bukti.created_at;
  -- Retry tidak mengambil ulang kru yang mungkin berubah setelah laporan pertama.
  select pengangkut into new.pengangkut from public.laporan_operasional where id = new.id;
  if not found then
    select string_agg(distinct nullif(btrim(j.pengangkut), ''), ', ' order by nullif(btrim(j.pengangkut), ''))
    into new.pengangkut
    from public.jadwal_pengangkutan j left join public.sopir s on s.id = j.sopir_id
    where (s.profile_id = v_bukti.sopir_id or (j.sopir_id is null and j.pengemudi = v_nama
        and (select count(*) from public.profiles p where p.role = 'sopir'
          and lower(btrim(p.nama_lengkap)) = lower(btrim(v_nama))) = 1))
      and (j.armada_id = v_armada or (j.armada_id is null and upper(btrim(j.plat_nomor)) =
        (select upper(btrim(plat_nomor)) from public.armada where id = v_armada)))
      and lower(btrim(j.lokasi)) = lower(btrim(v_lokasi))
      and j.tahun = extract(year from v_bukti.created_at at time zone 'Asia/Jakarta')::integer;
  end if;
  return new;
end; $$;
revoke all on function public.validasi_laporan_bukti() from public, anon, authenticated;
create trigger laporan_bukti_sesuai
  before insert or update of bukti_id, sopir_id, armada_id, lokasi, personil, tanggal_operasional, pengangkut
  on public.laporan_operasional
  for each row execute function public.validasi_laporan_bukti();

create or replace function public.simpan_laporan_operasional_batch(p_laporan jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_item record;
  v_id uuid;
begin
  if v_user is null or not public.is_kabid_or_admin() then
    raise exception 'Hanya Kabid dan Admin aktif yang dapat menyimpan laporan.' using errcode = '42501';
  end if;
  if p_laporan is null or jsonb_typeof(p_laporan) <> 'array' then
    raise exception 'Daftar lokasi laporan tidak valid.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_laporan) not between 1 and 500
    or (select count(distinct item->>'id') from jsonb_array_elements(p_laporan) item) <> jsonb_array_length(p_laporan) then
    raise exception 'Jumlah laporan harus 1–500 dengan ID unik.' using errcode = '22023';
  end if;
  for v_item in select item->>'id' id from jsonb_array_elements(p_laporan) item order by item->>'id' loop
    perform pg_advisory_xact_lock(hashtextextended(v_item.id, 0));
  end loop;
  perform 1 from public.bukti_pengangkutan b
    where b.id in (select (item->>'bukti_id')::uuid from jsonb_array_elements(p_laporan) item)
    order by b.id for update;
  for v_item in select * from jsonb_to_recordset(p_laporan) as x(
    id uuid, tanggal_operasional timestamptz, armada_id uuid, sopir_id uuid, personil text,
    lokasi text, biaya_bbm numeric, bukti_id uuid, catatan text) order by id loop
    if v_item.id is null or v_item.tanggal_operasional is null or not isfinite(v_item.tanggal_operasional)
      or v_item.armada_id is null or v_item.personil is null
      or char_length(btrim(v_item.personil)) not between 2 and 300
      or v_item.lokasi is null or char_length(btrim(v_item.lokasi)) not between 2 and 1500
      or v_item.biaya_bbm is null or v_item.biaya_bbm not between 0 and 100000000
      or v_item.biaya_bbm <> trunc(v_item.biaya_bbm) or char_length(v_item.catatan) > 500 then
      raise exception 'Data laporan operasional tidak valid.' using errcode = '22023';
    end if;
    insert into public.laporan_operasional as saved (
      id,tanggal_operasional,armada_id,sopir_id,personil,lokasi,biaya_bbm,bukti_id,catatan,dibuat_oleh
    ) values (v_item.id,v_item.tanggal_operasional,v_item.armada_id,v_item.sopir_id,v_item.personil,
      v_item.lokasi,v_item.biaya_bbm::bigint,v_item.bukti_id,v_item.catatan,v_user)
    on conflict(id) do update set id = excluded.id
      where row(saved.tanggal_operasional,saved.armada_id,saved.sopir_id,saved.personil,saved.lokasi,
        saved.biaya_bbm,saved.bukti_id,saved.catatan,saved.dibuat_oleh)
      is not distinct from row(excluded.tanggal_operasional,excluded.armada_id,excluded.sopir_id,
        excluded.personil,excluded.lokasi,excluded.biaya_bbm,excluded.bukti_id,excluded.catatan,excluded.dibuat_oleh)
    returning id into v_id;
    if not found then raise exception 'ID permintaan sudah dipakai untuk laporan berbeda.' using errcode = '22023'; end if;
  end loop;
  return jsonb_array_length(p_laporan);
end; $$;
revoke all on function public.simpan_laporan_operasional_batch(jsonb) from public, anon;
grant execute on function public.simpan_laporan_operasional_batch(jsonb) to authenticated;
notify pgrst, 'reload schema';
