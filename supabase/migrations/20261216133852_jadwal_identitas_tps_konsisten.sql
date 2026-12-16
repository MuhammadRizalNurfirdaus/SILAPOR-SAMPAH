-- Form Admin dan impor berbasis nama harus menjaga relasi TPS saat lokasi berubah.
create or replace function public.selaraskan_tps_jadwal()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.tps_id is not null and exists (
    select 1 from public.tps where id = new.tps_id
      and lower(btrim(nama)) = lower(btrim(new.lokasi))
  ) then return new; end if;
  select min(id::text)::uuid into new.tps_id from public.tps
  where lower(btrim(nama)) = lower(btrim(new.lokasi)) having count(*) = 1;
  return new;
end; $$;
revoke all on function public.selaraskan_tps_jadwal() from public, anon, authenticated;
create trigger jadwal_selaraskan_tps
before insert or update of lokasi on public.jadwal_pengangkutan
for each row execute function public.selaraskan_tps_jadwal();

update public.jadwal_pengangkutan set lokasi = lokasi;
notify pgrst, 'reload schema';
