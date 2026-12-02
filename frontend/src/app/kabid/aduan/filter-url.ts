export function buildAduanFilterUrl({
  status,
  from,
  to,
  tpsId,
}: {
  status: string;
  from: string;
  to: string;
  tpsId: string;
}): string {
  const params = new URLSearchParams();
  if (status && status !== 'semua') params.set('status', status);
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  if (tpsId) params.set('tpsId', tpsId);
  params.set('page', '1');
  return `/kabid/aduan?${params.toString()}`;
}
