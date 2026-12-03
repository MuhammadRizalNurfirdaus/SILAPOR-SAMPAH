import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { deleteObject } from '@/lib/storage/idrive';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  // Verifikasi CRON_SECRET jika dikonfigurasi di environment Vercel
  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Hapus otomatis arsip aduan selesai/ditolak + foto storage (> 2 tahun) agar tidak menumpuk & patuh UU PDP
    const cutoff = new Date(Date.now() - 2 * 365 * 24 * 60 * 60 * 1000).toISOString();
    const { data: oldAduan, error: fetchErr } = await supabaseAdmin
      .from('aduan')
      .select('id, foto_path')
      .in('status', ['selesai', 'ditolak'])
      .lt('updated_at', cutoff)
      .limit(500);

    if (fetchErr) {
      console.error('[CRON RETENSI UU PDP] Gagal memeriksa aduan lama:', fetchErr);
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }

    let deletedCount = 0;
    if (oldAduan && oldAduan.length > 0) {
      for (const row of oldAduan) {
        if (row.foto_path) {
          try {
            await deleteObject('aduan-foto', row.foto_path);
          } catch (err) {
            console.error('[CRON RETENSI] Gagal hapus foto aduan lama:', err);
          }
        }
      }
      const ids = oldAduan.map((r) => r.id);
      await supabaseAdmin.from('respon_aduan').delete().in('aduan_id', ids);
      const { error: delErr } = await supabaseAdmin.from('aduan').delete().in('id', ids);
      if (!delErr) deletedCount = ids.length;
    }

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      jumlah_dihapus: deletedCount,
      message: `Retensi otomatis selesai: ${deletedCount} arsip aduan lama (> 2 tahun) & fotonya dihapus permanen.`,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
