alter table public.sopir
  add column if not exists profile_id uuid references public.profiles(id) on delete set null;
create unique index if not exists sopir_profile_id_key on public.sopir (profile_id);

alter table public.jadwal_pengangkutan
  add column if not exists sopir_id uuid references public.sopir(id) on delete set null;
create index if not exists idx_jadwal_sopir_id on public.jadwal_pengangkutan (sopir_id);

-- Hubungkan data lama hanya jika nama menunjuk tepat satu akun dan satu master.
with cocok as (
  select s.id as sopir_id, p.id as profile_id,
    count(*) over (partition by s.id) as akun_cocok,
    count(*) over (partition by p.id) as sopir_cocok
  from public.sopir s
  join public.profiles p on lower(btrim(p.nama_lengkap)) = lower(btrim(s.nama))
  where s.profile_id is null and p.role = 'sopir'
    and not exists (select 1 from public.sopir terhubung where terhubung.profile_id = p.id)
)
update public.sopir s set profile_id = c.profile_id
from cocok c where s.id = c.sopir_id and c.akun_cocok = 1 and c.sopir_cocok = 1;

with cocok as (
  select j.id as jadwal_id, s.id as sopir_id, count(*) over (partition by j.id) as jumlah
  from public.jadwal_pengangkutan j
  join public.sopir s on lower(btrim(j.pengemudi)) = lower(btrim(s.nama))
    and j.armada_id is not distinct from s.armada_id
  where j.sopir_id is null
)
update public.jadwal_pengangkutan j set sopir_id = c.sopir_id
from cocok c where j.id = c.jadwal_id and c.jumlah = 1;

drop policy if exists sopir_select_staff on public.sopir;
create policy sopir_select_staff on public.sopir for select to authenticated
using (
  (select public.is_kabid_or_admin())
  or (profile_id = (select auth.uid()) and is_active and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'sopir' and p.is_active
  ))
);

drop policy if exists jadwal_pengangkutan_select_staff on public.jadwal_pengangkutan;
create policy jadwal_pengangkutan_select_staff on public.jadwal_pengangkutan for select to authenticated
using (
  (select public.is_kabid_or_admin())
  or exists (
    select 1 from public.sopir s
    where s.id = jadwal_pengangkutan.sopir_id
      and s.profile_id = (select auth.uid()) and s.is_active
  )
);

create or replace function public.validasi_lokasi_bukti()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  lokasi_input text := btrim(coalesce(new.lokasi_nama,
    substring(new.keterangan from '^\[Lokasi: ([^]]+)\]')));
  waktu_wib timestamp := now() at time zone 'Asia/Jakarta';
  lokasi_jadwal text;
begin
  if nullif(lokasi_input, '') is null then
    raise exception using errcode = '23514', message = 'Pilih TPS sesuai jadwal pengangkutan hari ini.';
  end if;

  select j.lokasi into lokasi_jadwal
  from public.perjalanan p
  join public.profiles pr on pr.id = p.sopir_id
  join public.armada a on a.id = p.armada_id
  join public.sopir s on s.profile_id = p.sopir_id and s.is_active
  join public.jadwal_pengangkutan j on j.sopir_id = s.id
    and (j.armada_id = p.armada_id or
      (j.armada_id is null and upper(btrim(j.plat_nomor)) = upper(btrim(a.plat_nomor))))
  where p.id = new.perjalanan_id and p.sopir_id = new.sopir_id
    and p.status = 'berjalan' and pr.is_active and pr.role = 'sopir'
    and j.tahun = extract(year from waktu_wib)::integer
    and lower(btrim(j.lokasi)) = lower(lokasi_input)
    and case extract(isodow from waktu_wib)::integer
      when 1 then j.senin when 2 then j.selasa when 3 then j.rabu
      when 4 then j.kamis when 5 then j.jumat when 6 then j.sabtu else j.minggu end
  order by j.id limit 1;

  if lokasi_jadwal is null then
    raise exception using errcode = '23514', message = 'TPS tidak termasuk jadwal sopir dan armada hari ini.';
  end if;
  if new.tps_id is not null and not exists (
    select 1 from public.tps t where t.id = new.tps_id and t.is_active
      and lower(btrim(t.nama)) = lower(btrim(lokasi_jadwal))
  ) then
    raise exception using errcode = '23514', message = 'TPS tidak sesuai lokasi jadwal yang dipilih.';
  end if;
  new.lokasi_nama := btrim(lokasi_jadwal);
  return new;
end;
$$;

notify pgrst, 'reload schema';
