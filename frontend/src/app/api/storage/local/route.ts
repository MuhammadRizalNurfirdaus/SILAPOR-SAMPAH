import { readLocalSignedObject } from '@/lib/storage/idrive';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const token = new URL(request.url).searchParams.get('token');
    if (!token) return new Response('Foto tidak ditemukan', { status: 404 });
    const { bytes, contentType } = await readLocalSignedObject(token);
    return new Response(Buffer.from(bytes), {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      },
    });
  } catch {
    return new Response('Foto tidak ditemukan atau tautan kedaluwarsa', { status: 404 });
  }
}
