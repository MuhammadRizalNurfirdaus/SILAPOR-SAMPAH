-- Selaraskan model lama (satu armada dengan lokasi text[]) ke satu baris per TPS.
-- ID dan waktu pembuatan baris asal tetap dipakai untuk TPS pertamanya.
create table if not exists public.jadwal_pengangkutan (
  id uuid primary key default gen_random_uuid(),
  nomor_urut integer not null,
  pengemudi text not null,
  pengangkut text,
  armada_id uuid references public.armada(id) on delete set null,
  plat_nomor text not null,
  jenis_armada text not null check (jenis_armada in ('Arm Roll', 'Dump Truck')),
  lokasi text not null,
  jml_per_minggu integer not null default 1 check (jml_per_minggu >= 0),
  senin boolean not null default false,
  selasa boolean not null default false,
  rabu boolean not null default false,
  kamis boolean not null default false,
  jumat boolean not null default false,
  sabtu boolean not null default false,
  minggu boolean not null default false,
  keterangan text,
  tahun integer not null default 2026,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'jadwal_pengangkutan' and column_name = 'no'
  ) then
    alter table public.jadwal_pengangkutan
      drop constraint if exists jadwal_pengangkutan_no_key,
      drop constraint if exists jadwal_pengangkutan_armada_key,
      drop constraint if exists jadwal_pengangkutan_jenis_armada_check;
    alter table public.jadwal_pengangkutan rename column no to nomor_urut;
    alter table public.jadwal_pengangkutan rename column armada to plat_nomor;
    update public.jadwal_pengangkutan
      set jenis_armada = case jenis_armada when 'arm_roll' then 'Arm Roll' else 'Dump Truck' end;
    alter table public.jadwal_pengangkutan
      add constraint jadwal_pengangkutan_jenis_armada_check
      check (jenis_armada in ('Arm Roll', 'Dump Truck'));
  end if;
end $$;

alter table public.jadwal_pengangkutan
  add column if not exists pengangkut text,
  add column if not exists armada_id uuid references public.armada(id) on delete set null,
  add column if not exists jml_per_minggu integer not null default 0 check (jml_per_minggu >= 0),
  add column if not exists senin boolean not null default false,
  add column if not exists selasa boolean not null default false,
  add column if not exists rabu boolean not null default false,
  add column if not exists kamis boolean not null default false,
  add column if not exists jumat boolean not null default false,
  add column if not exists sabtu boolean not null default false,
  add column if not exists minggu boolean not null default false,
  add column if not exists keterangan text,
  add column if not exists sesi_2 text,
  add column if not exists tahun integer not null default 2026,
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'jadwal_pengangkutan'
      and column_name = 'lokasi' and data_type = 'ARRAY'
  ) then
    create temporary table jadwal_lokasi_lama on commit drop as
      select id, lokasi from public.jadwal_pengangkutan;
    alter table public.jadwal_pengangkutan alter column lokasi drop default;
    alter table public.jadwal_pengangkutan alter column lokasi type text
      using coalesce(lokasi[array_lower(lokasi, 1)], '');
    insert into public.jadwal_pengangkutan (
      nomor_urut, pengemudi, plat_nomor, jenis_armada, lokasi, created_at
    )
    select j.nomor_urut, j.pengemudi, j.plat_nomor, j.jenis_armada, coalesce(l.nama, ''), j.created_at
    from public.jadwal_pengangkutan j
    join jadwal_lokasi_lama lama on lama.id = j.id
    cross join lateral unnest(lama.lokasi) with ordinality as l(nama, urutan)
    where l.urutan > 1;
  end if;
end $$;

update public.jadwal_pengangkutan j
  set armada_id = a.id
  from public.armada a
  where j.armada_id is null and j.plat_nomor = a.plat_nomor;

create unique index if not exists jadwal_pengangkutan_nomor_urut_plat_nomor_lokasi_tahun_key
  on public.jadwal_pengangkutan (nomor_urut, plat_nomor, lokasi, tahun);
create index if not exists idx_jadwal_armada_id on public.jadwal_pengangkutan (armada_id);
create index if not exists idx_jadwal_nomor_urut on public.jadwal_pengangkutan (nomor_urut);

-- Jadwal lama boleh belum memiliki sesi; semua penambahan/perubahan wajib mengisinya.
alter table public.jadwal_pengangkutan
  add constraint jadwal_sesi_1_wajib
    check (keterangan is not null and keterangan in ('Pagi', 'Siang')) not valid,
  add constraint jadwal_sesi_2_valid
    check (sesi_2 is null or (sesi_2 in ('Pagi', 'Siang') and sesi_2 <> keterangan));

do $$
begin
  if not exists (
    select 1 from public.jadwal_pengangkutan
    where keterangan is null or keterangan not in ('Pagi', 'Siang')
  ) then
    alter table public.jadwal_pengangkutan validate constraint jadwal_sesi_1_wajib;
  end if;
end $$;

drop trigger if exists trg_jadwal_pengangkutan_updated on public.jadwal_pengangkutan;
create trigger trg_jadwal_pengangkutan_updated
  before update on public.jadwal_pengangkutan
  for each row execute function public.set_updated_at();

alter table public.jadwal_pengangkutan enable row level security;
revoke all on table public.jadwal_pengangkutan from anon, authenticated;
grant select, insert, update, delete on table public.jadwal_pengangkutan to authenticated, service_role;

drop policy if exists jadwal_pengangkutan_select_staff on public.jadwal_pengangkutan;
drop policy if exists "Jadwal dapat dibaca publik dan staf" on public.jadwal_pengangkutan;
drop policy if exists "Admin dan Kabid kelola jadwal" on public.jadwal_pengangkutan;

create policy jadwal_pengangkutan_select_staff on public.jadwal_pengangkutan
  for select to authenticated
  using (
    (select public.is_kabid_or_admin())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'sopir' and p.is_active
        and lower(btrim(p.nama_lengkap)) = lower(btrim(jadwal_pengangkutan.pengemudi))
    )
  );
create policy jadwal_pengangkutan_insert_admin on public.jadwal_pengangkutan
  for insert to authenticated with check ((select public.is_admin()));
create policy jadwal_pengangkutan_update_admin on public.jadwal_pengangkutan
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy jadwal_pengangkutan_delete_admin on public.jadwal_pengangkutan
  for delete to authenticated using ((select public.is_admin()));

comment on column public.jadwal_pengangkutan.keterangan is 'Sesi 1 wajib untuk jadwal baru atau yang diubah: Pagi atau Siang.';
comment on column public.jadwal_pengangkutan.sesi_2 is 'Sesi 2 opsional, berbeda dari Sesi 1; memakai TPS dan hari yang sama.';
notify pgrst, 'reload schema';
