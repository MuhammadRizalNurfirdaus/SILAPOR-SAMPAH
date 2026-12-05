-- Retensi masih menunggu keputusan DLH. Tutup RPC agar tidak ada role API
-- yang dapat mengubah data aduan selama kebijakan belum ditetapkan.
create or replace function public.anonimkan_aduan_kadaluwarsa(p_tahun int default 2)
returns table (jumlah_dianonimkan int)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception 'Retensi aduan ditunda menunggu keputusan DLH.'
    using errcode = '55000';
end;
$$;

revoke all on function public.anonimkan_aduan_kadaluwarsa(int)
  from public, anon, authenticated, service_role;
