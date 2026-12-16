const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function isAduanExpired(status: string, createdAt: string, now = Date.now()): boolean {
  if (status !== 'baru' && status !== 'diproses') return false;
  const createdAtMs = Date.parse(createdAt);
  return Number.isFinite(createdAtMs) && now - createdAtMs > SEVEN_DAYS_MS;
}
