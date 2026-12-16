-- Identitas TPS tetap mengikuti master, bukan nama tampilan yang bisa berubah.
alter table public.jadwal_pengangkutan add column tps_id uuid references public.tps(id) on delete set null;
create index idx_jadwal_tps on public.jadwal_pengangkutan(tps_id);
with unik as (
  select lower(btrim(nama)) nama, min(id::text)::uuid id
  from public.tps group by lower(btrim(nama)) having count(*) = 1
)
update public.jadwal_pengangkutan j set tps_id = u.id
from unik u where lower(btrim(j.lokasi)) = u.nama;

create or replace function public.validasi_laporan_bukti()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  v_bukti public.bukti_pengangkutan%rowtype;
  v_armada uuid;
  v_lokasi text;
  v_nama text;
  v_tps uuid;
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
  select pengangkut into new.pengangkut from public.laporan_operasional where id = new.id;
  if not found then
    v_tps := v_bukti.tps_id;
    if v_tps is null then
      select min(id::text)::uuid into v_tps from public.tps
      where lower(btrim(nama)) = lower(btrim(v_lokasi)) having count(*) = 1;
    end if;
    select string_agg(distinct nullif(btrim(j.pengangkut), ''), ', ' order by nullif(btrim(j.pengangkut), ''))
    into new.pengangkut
    from public.jadwal_pengangkutan j left join public.sopir s on s.id = j.sopir_id
    where (s.profile_id = v_bukti.sopir_id or (j.sopir_id is null
        and lower(btrim(j.pengemudi)) = lower(btrim(v_nama))
        and (select count(*) from public.profiles p where p.role = 'sopir'
          and lower(btrim(p.nama_lengkap)) = lower(btrim(v_nama))) = 1))
      and (j.armada_id = v_armada or (j.armada_id is null and upper(btrim(j.plat_nomor)) =
        (select upper(btrim(plat_nomor)) from public.armada where id = v_armada)))
      and (case when j.tps_id is not null and v_tps is not null then j.tps_id = v_tps
        else lower(btrim(j.lokasi)) = lower(btrim(v_lokasi)) and
          (select count(*) from public.tps where lower(btrim(nama)) = lower(btrim(v_lokasi))) <= 1 end)
      and j.tahun = extract(year from v_bukti.created_at at time zone 'Asia/Jakarta')::integer;
  end if;
  return new;
end; $$;
revoke all on function public.validasi_laporan_bukti() from public, anon, authenticated;
notify pgrst, 'reload schema';
