import type { SupabaseClient } from '@supabase/supabase-js';

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function isAduanExpired(status: string, createdAt: string, now = Date.now()): boolean {
  if (status !== 'baru' && status !== 'diproses') return false;
  const createdAtMs = Date.parse(createdAt);
  return Number.isFinite(createdAtMs) && now - createdAtMs > SEVEN_DAYS_MS;
}

/**
 * Menghapus aduan yang sudah berumur lebih dari 7 hari secara otomatis saat Kabid membuka daftar aduan.
 */
export async function hapusAduanLebihSeminggu(
  adminClient: SupabaseClient | null | undefined,
  deleteFoto?: (bucket: string, path: string) => Promise<unknown>,
  now = Date.now()
): Promise<number> {
  if (!adminClient) return 0;
  const cutoffIso = new Date(now - SEVEN_DAYS_MS).toISOString();
  const { data: expiredRows, error: fetchErr } = await adminClient
    .from('aduan')
    .select('id, foto_path')
    .lt('created_at', cutoffIso);

  if (fetchErr || !expiredRows || expiredRows.length === 0) return 0;

  const ids = expiredRows.map((r: { id: string }) => r.id);
  const { error: deleteErr } = await adminClient
    .from('aduan')
    .delete()
    .in('id', ids);

  if (deleteErr) return 0;

  if (deleteFoto) {
    await Promise.allSettled(
      expiredRows
        .filter((r: { foto_path?: string | null }) => Boolean(r.foto_path))
        .map((r: { foto_path: string }) => deleteFoto('aduan-foto', r.foto_path))
    );
  }
  return ids.length;
}
