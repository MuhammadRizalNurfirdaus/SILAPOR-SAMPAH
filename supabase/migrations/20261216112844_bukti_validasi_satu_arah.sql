create function public.jaga_validasi_bukti_final()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.status_validasi <> 'menunggu'
    and new.status_validasi is distinct from old.status_validasi then
    raise exception 'Keputusan validasi final tidak dapat diubah.' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.jaga_validasi_bukti_final() from public, anon, authenticated;

create trigger bukti_validasi_final
  before update on public.bukti_pengangkutan
  for each row execute function public.jaga_validasi_bukti_final();
