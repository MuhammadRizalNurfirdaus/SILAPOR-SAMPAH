import { Suspense } from 'react';
import { Metadata } from 'next';
import Link from 'next/link';
import HeaderDLH from '@/components/layout/HeaderDLH';
import Navbar from '@/components/layout/Navbar';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { createSignedObjectUrl, deleteObject } from '@/lib/storage/idrive';
import { hapusAduanLebihSeminggu } from '@/lib/kabid/aduan-expiry';
import { CekStatusForm, PublicAduanItem, PublicTpsOption } from './CekStatusForm';

export const metadata: Metadata = {
  title: 'Cek Status Aduan | SILAPOR SAMPAH DLH Kuningan',
  description:
    'Lihat daftar aduan masyarakat dan pantau status penanganan lokasi sampah berdasarkan TPS di Kabupaten Kuningan.',
};

export const dynamic = 'force-dynamic';

export default async function CekStatusPage() {
  // ponytail: bersihkan aduan > 7 hari saat warga membuka Cek Status Aduan
  await hapusAduanLebihSeminggu(supabaseAdmin, (bucket, path) =>
    deleteObject(bucket === 'aduan-foto' ? 'aduan-foto' : 'bukti-pengangkutan', path)
  );

  const [aduanRes, tpsRes] = await Promise.all([
    supabaseAdmin
      .from('aduan')
      .select(
        'id, kode_tiket, status, deskripsi_lokasi, tps_id, created_at, updated_at, tps(id, nama, kecamatan), respon_aduan(status_baru, catatan, foto_path, created_at, tampil_ke_publik)'
      )
      .order('created_at', { ascending: false }),
    supabaseAdmin
      .from('tps')
      .select('id, nama, kecamatan')
      .eq('is_active', true)
      .order('nama', { ascending: true }),
  ]);

  if (aduanRes.error) {
    console.error('Gagal memuat daftar aduan publik:', aduanRes.error.message);
  }
  if (tpsRes.error) {
    console.error('Gagal memuat daftar TPS:', tpsRes.error.message);
  }

  const aduanList: PublicAduanItem[] = await Promise.all(
    (aduanRes.data || []).map(async (row) => {
      const tpsObj = Array.isArray(row.tps) ? row.tps[0] ?? null : row.tps;
      const responArr = Array.isArray(row.respon_aduan) ? row.respon_aduan : [];
      const publicRespon = await Promise.all(
        responArr
          .filter((r) => r.tampil_ke_publik)
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
          .map(async (r) => {
            let fotoUrl: string | null = null;
            if (r.foto_path) {
              try {
                fotoUrl = await createSignedObjectUrl('bukti-pengangkutan', r.foto_path, 300);
              } catch {
                fotoUrl = null;
              }
            }
            return {
              status: r.status_baru,
              catatan: r.catatan,
              waktu: r.created_at,
              foto_url: fotoUrl,
            };
          })
      );

      return {
        id: row.id,
        kode_tiket: row.kode_tiket,
        status: row.status,
        deskripsi_lokasi: row.deskripsi_lokasi,
        tps_id: row.tps_id,
        tps: tpsObj ? { id: tpsObj.id, nama: tpsObj.nama, kecamatan: tpsObj.kecamatan } : null,
        created_at: row.created_at,
        updated_at: row.updated_at,
        respon: publicRespon,
      };
    })
  );

  const tpsOptions = (tpsRes.data || []) as PublicTpsOption[];

  return (
    <div className="min-h-dvh bg-bg flex flex-col">
      <HeaderDLH />
      <Navbar />

      <main className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 w-full min-w-0 flex flex-col items-center">
        <div className="w-full min-w-0 max-w-4xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <h1 className="text-2xl font-bold text-primary-dark tracking-tight">
                Cek Status Aduan
              </h1>
              <p className="text-base text-gray-700 leading-relaxed">
                Cari aduan untuk melihat status dan tindak lanjut petugas.
              </p>
            </div>
            <Link
              href="/aduan/baru"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg border border-primary text-primary-dark text-base font-semibold hover:bg-primary-light transition-colors shrink-0 min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Buat Aduan
            </Link>
          </div>

          <Suspense
            fallback={
              <div className="p-8 text-center text-sm text-gray-500">
                Memuat daftar aduan...
              </div>
            }
          >
            <CekStatusForm
              initialAduan={aduanList}
              tpsOptions={tpsOptions}
              loadError={aduanRes.error ? 'Gagal memuat daftar aduan. Silakan muat ulang halaman.' : null}
            />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
