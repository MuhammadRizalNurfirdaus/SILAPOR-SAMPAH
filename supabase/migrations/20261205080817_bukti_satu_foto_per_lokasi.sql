alter table public.bukti_pengangkutan
  add column lokasi_nama text;

-- Simpan satu penanda unik tanpa menghapus foto lama yang pernah terduplikasi.
with lokasi_lama as (
  select b.id, b.perjalanan_id, b.created_at,
    coalesce(nullif(btrim(t.nama), ''),
      substring(b.keterangan from '^\[Lokasi: ([^]]+)\]')) as lokasi
  from public.bukti_pengangkutan b
  left join public.tps t on t.id = b.tps_id
), urutan as (
  select id, btrim(lokasi) as lokasi,
    row_number() over (
      partition by perjalanan_id, lower(btrim(lokasi))
      order by created_at, id
    ) as nomor
  from lokasi_lama
  where nullif(btrim(lokasi), '') is not null
)
update public.bukti_pengangkutan b
set lokasi_nama = u.lokasi
from urutan u
where b.id = u.id and u.nomor = 1;

create unique index bukti_perjalanan_lokasi_unique
  on public.bukti_pengangkutan (perjalanan_id, lower(btrim(lokasi_nama)))
  where lokasi_nama is not null;

-- Tetap memakai hak akses pemanggil dan RLS perjalanan/jadwal yang sudah ada.
create function public.validasi_lokasi_bukti()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  lokasi_input text := btrim(coalesce(new.lokasi_nama,
    substring(new.keterangan from '^\[Lokasi: ([^]]+)\]')));
  waktu_wib timestamp := now() at time zone 'Asia/Jakarta';
  lokasi_jadwal text;
begin
  if nullif(lokasi_input, '') is null then
    raise exception using errcode = '23514',
      message = 'Pilih TPS sesuai jadwal pengangkutan hari ini.';
  end if;

  select j.lokasi into lokasi_jadwal
  from public.perjalanan p
  join public.profiles pr on pr.id = p.sopir_id
  join public.armada a on a.id = p.armada_id
  join public.jadwal_pengangkutan j
    on lower(btrim(j.pengemudi)) = lower(btrim(pr.nama_lengkap))
    and (j.armada_id = p.armada_id or
      (j.armada_id is null and upper(btrim(j.plat_nomor)) = upper(btrim(a.plat_nomor))))
  where p.id = new.perjalanan_id
    and p.sopir_id = new.sopir_id
    and p.status = 'berjalan'
    and pr.is_active
    and j.tahun = extract(year from waktu_wib)::integer
    and lower(btrim(j.lokasi)) = lower(lokasi_input)
    and case extract(isodow from waktu_wib)::integer
      when 1 then j.senin when 2 then j.selasa when 3 then j.rabu
      when 4 then j.kamis when 5 then j.jumat when 6 then j.sabtu
      else j.minggu
    end
  order by j.id
  limit 1;

  if lokasi_jadwal is null then
    raise exception using errcode = '23514',
      message = 'TPS tidak termasuk jadwal sopir dan armada hari ini.';
  end if;

  if new.tps_id is not null and not exists (
    select 1 from public.tps t
    where t.id = new.tps_id and t.is_active
      and lower(btrim(t.nama)) = lower(btrim(lokasi_jadwal))
  ) then
    raise exception using errcode = '23514',
      message = 'TPS tidak sesuai lokasi jadwal yang dipilih.';
  end if;

  new.lokasi_nama := btrim(lokasi_jadwal);
  return new;
end;
$$;

revoke all on function public.validasi_lokasi_bukti() from public, anon;
grant execute on function public.validasi_lokasi_bukti() to authenticated, service_role;

create trigger bukti_validasi_lokasi
  before insert on public.bukti_pengangkutan
  for each row execute function public.validasi_lokasi_bukti();
