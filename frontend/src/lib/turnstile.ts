/**
 * Memvalidasi token Cloudflare Turnstile dari sisi server.
 */
export async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  const isProduction = process.env.NODE_ENV === 'production';
  if (!secret) {
    return !isProduction;
  }

  if (isProduction && /^[123]x0{31}AA$/.test(secret)) return false;
  if (!token.trim()) return false;

  // Token dummy hanya untuk pengembangan dengan kunci uji yang selalu sukses.
  if (token === 'XXXX.DUMMY.TOKEN.XXXX') {
    return !isProduction && secret === '1x0000000000000000000000000000000AA';
  }

  try {
    const params = new URLSearchParams({
      secret,
      response: token,
    });
    const cleanIp = ip.trim();
    if (cleanIp && cleanIp.toLowerCase() !== 'unknown') {
      params.set('remoteip', cleanIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data?.success !== true) {
      console.error('Turnstile verification rejected:', data?.['error-codes'] ?? 'unknown');
      return false;
    }
    return true;
  } catch {
    console.error('Turnstile verification failed');
    return false;
  }
}
