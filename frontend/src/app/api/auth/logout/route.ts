import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Location relatif: req.url bisa berisi host localhost di balik Cloudflare Tunnel.
async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return new NextResponse(null, { status: 303, headers: { Location: '/login' } });
}

export const POST = logout;
export const GET = logout;
