export type UrutanPlat = 'default' | 'asc' | 'desc';

export function bandingkanPlat(
  a: string | null | undefined,
  b: string | null | undefined,
  urutan: UrutanPlat,
): number {
  if (urutan === 'default') return 0;

  const platA = a?.trim() ?? '';
  const platB = b?.trim() ?? '';
  if (!platA) return platB ? 1 : 0;
  if (!platB) return -1;

  return platA.localeCompare(platB, 'id', { numeric: true, sensitivity: 'base' }) *
    (urutan === 'desc' ? -1 : 1);
}
