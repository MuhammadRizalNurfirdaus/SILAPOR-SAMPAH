-- Tambah kolom password_plain pada profiles agar admin dapat melihat password yang dibuat/diubah
alter table public.profiles
  add column if not exists password_plain text;

-- Tabel master Sopir (terhubung ke armada + daftar personil khusus Dump Truck)
create table if not exists public.sopir (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  armada_id uuid references public.armada(id) on delete set null,
  no_hp text,
  personil text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sopir_armada_id on public.sopir (armada_id);
create index if not exists idx_sopir_nama on public.sopir (lower(btrim(nama)));

drop trigger if exists trg_sopir_updated on public.sopir;
create trigger trg_sopir_updated
  before update on public.sopir
  for each row execute function public.set_updated_at();

alter table public.sopir enable row level security;
revoke all on table public.sopir from anon, authenticated;
grant select, insert, update, delete on table public.sopir to authenticated, service_role;

drop policy if exists sopir_select_staff on public.sopir;
create policy sopir_select_staff on public.sopir
  for select to authenticated
  using (public.is_kabid_or_admin());

drop policy if exists sopir_insert_admin on public.sopir;
create policy sopir_insert_admin on public.sopir
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists sopir_update_admin on public.sopir;
create policy sopir_update_admin on public.sopir
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists sopir_delete_admin on public.sopir;
create policy sopir_delete_admin on public.sopir
  for delete to authenticated
  using (public.is_admin());

-- Seed data sopir awal dari jadwal_pengangkutan yang sudah ada
insert into public.sopir (nama, armada_id, personil)
select distinct on (lower(btrim(j.pengemudi)))
  btrim(j.pengemudi) as nama,
  j.armada_id,
  case
    when j.pengangkut is not null and btrim(j.pengangkut) <> '' then
      array(
        select btrim(p)
        from unnest(string_to_array(j.pengangkut, ',')) as p
        where btrim(p) <> ''
      )
    else '{}'::text[]
  end as personil
from public.jadwal_pengangkutan j
where btrim(j.pengemudi) <> ''
order by lower(btrim(j.pengemudi)), j.created_at asc;
