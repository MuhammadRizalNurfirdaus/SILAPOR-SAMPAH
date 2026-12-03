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
    // 1. Anonimisasi otomatis identitas pelapor aduan selesai > 2 tahun (UU No. 27/2022 PDP)
    const { data, error } = await supabaseAdmin.rpc('anonimkan_aduan_kadaluwarsa', {
      p_tahun: 2,
    });

    if (error) {
      console.error('[CRON RETENSI UU PDP] Gagal menjalankan anonimisasi:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const count =
      data && Array.isArray(data) && data.length > 0
        ? data[0].jumlah_dianonimkan
        : 0;

    // 2. Hapus otomatis arsip aduan selesai/ditolak + foto storage (> 2 tahun) agar tidak menumpuk
    const cutoff = new Date(Date.now() - 2 * 365 * 24 * 60 * 60 * 1000).toISOString();
    const { data: oldAduan } = await supabaseAdmin
      .from('aduan')
      .select('id, foto_path')
      .in('status', ['selesai', 'ditolak'])
      .lt('updated_at', cutoff)
      .limit(500);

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
      jumlah_dianonimkan: count,
      jumlah_dihapus: deletedCount,
      message: `Retensi otomatis selesai: ${count} identitas disamarkan, ${deletedCount} arsip aduan lama dihapus.`,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
