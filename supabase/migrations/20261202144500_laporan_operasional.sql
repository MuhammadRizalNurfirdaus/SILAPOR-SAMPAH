-- =====================================================================
-- SILAPOR SAMPAH — Tabel Laporan Operasional & Biaya BBM (Input Kabid)
-- =====================================================================

create table if not exists public.laporan_operasional (
  id                  uuid primary key default gen_random_uuid(),
  tanggal_operasional timestamptz not null default now(),
  armada_id           uuid not null references public.armada(id),
  personil            text not null check (char_length(trim(personil)) between 2 and 300),
  lokasi              text not null check (char_length(trim(lokasi)) between 2 and 500),
  biaya_bbm           bigint not null default 0 check (biaya_bbm >= 0),
  foto_path           text,
  catatan             text check (catatan is null or char_length(catatan) <= 500),
  dibuat_oleh         uuid not null default auth.uid() references public.profiles(id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create trigger trg_laporan_operasional_updated
  before update on public.laporan_operasional
  for each row execute function public.set_updated_at();

create index if not exists idx_laporan_operasional_tanggal
  on public.laporan_operasional (tanggal_operasional desc);
create index if not exists idx_laporan_operasional_armada
  on public.laporan_operasional (armada_id);

-- RLS: hanya Kabid dan Admin (anon tidak punya akses)
alter table public.laporan_operasional enable row level security;

create policy laporan_operasional_select_staff
  on public.laporan_operasional for select to authenticated
  using (public.is_kabid_or_admin());

create policy laporan_operasional_insert_staff
  on public.laporan_operasional for insert to authenticated
  with check (public.is_kabid_or_admin() and dibuat_oleh = (select auth.uid()));

create policy laporan_operasional_update_staff
  on public.laporan_operasional for update to authenticated
  using (public.is_kabid_or_admin())
  with check (public.is_kabid_or_admin());

create policy laporan_operasional_delete_staff
  on public.laporan_operasional for delete to authenticated
  using (public.is_kabid_or_admin());

-- Storage bucket privat untuk foto dokumentasi laporan operasional
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'laporan-operasional',
  'laporan-operasional',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "laporan_operasional_upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'laporan-operasional'
    and public.is_kabid_or_admin()
  );

create policy "laporan_operasional_read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'laporan-operasional'
    and public.is_kabid_or_admin()
  );

create policy "laporan_operasional_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'laporan-operasional'
    and public.is_kabid_or_admin()
  );
