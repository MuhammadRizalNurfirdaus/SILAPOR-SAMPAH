import Link from 'next/link';
import HeaderDLH from '@/components/layout/HeaderDLH';
import Navbar from '@/components/layout/Navbar';

export default function Home() {
  return (
    <div className="min-h-dvh bg-bg flex flex-col">
      <HeaderDLH />
      <Navbar />

      <main className="w-full max-w-screen-xl mx-auto flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-8 sm:space-y-10">
        <section className="max-w-3xl space-y-5">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-primary-dark tracking-tight">
              Layanan Sampah Kuningan
            </h1>
            <p className="text-base text-gray-700 leading-relaxed">
              Laporkan TPS yang belum diangkut dan pantau penanganan aduan Anda.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/aduan/baru" className="flex min-h-[48px] items-center justify-center rounded-lg bg-primary px-5 py-3 text-base font-bold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              Buat Aduan
            </Link>
            <Link href="/cek-status" className="flex min-h-[48px] items-center justify-center rounded-lg border border-primary px-5 py-3 text-base font-semibold text-primary-dark transition-colors hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              Cek Status Aduan
            </Link>
          </div>
        </section>

        <nav aria-label="Informasi pengangkutan" className="grid gap-3 border-y border-primary/20 py-4 sm:grid-cols-2 sm:gap-6">
          <Link href="/peta" className="min-w-0 min-h-[44px] rounded py-2 focus-visible:outline-2 focus-visible:outline-primary">
            <span className="font-semibold text-primary-dark underline underline-offset-4">Peta Armada</span>
            <p className="mt-1 text-sm text-gray-600">Lihat posisi terakhir armada yang beroperasi.</p>
          </Link>
          <Link href="/jadwal" className="min-w-0 min-h-[44px] rounded py-2 focus-visible:outline-2 focus-visible:outline-primary">
            <span className="font-semibold text-primary-dark underline underline-offset-4">Jadwal Armada</span>
            <p className="mt-1 text-sm text-gray-600">Lihat jadwal pengangkutan berdasarkan tanggal.</p>
          </Link>
        </nav>

        <section id="alur-layanan" aria-labelledby="judul-alur" className="space-y-4">
          <h2 id="judul-alur" className="text-lg font-bold text-gray-900">Alur aduan</h2>
          <ol className="grid gap-4 pl-5 sm:grid-cols-3 sm:gap-8 list-decimal marker:font-semibold marker:text-primary-dark">
            <li className="pl-1">
              <h3 className="font-semibold text-gray-900">Kirim aduan</h3>
              <p className="mt-1 text-sm text-gray-700 leading-relaxed">Pilih TPS, jelaskan kondisinya, dan lampirkan foto.</p>
            </li>
            <li className="pl-1">
              <h3 className="font-semibold text-gray-900">Petugas meninjau</h3>
              <p className="mt-1 text-sm text-gray-700 leading-relaxed">Petugas DLH memeriksa aduan dan mencatat tindak lanjut.</p>
            </li>
            <li className="pl-1">
              <h3 className="font-semibold text-gray-900">Cek penanganan</h3>
              <p className="mt-1 text-sm text-gray-700 leading-relaxed">Simpan nomor laporan dan lihat perkembangannya di Cek Status Aduan.</p>
            </li>
          </ol>
        </section>

        <div className="grid gap-8 border-t border-primary/20 pt-6 lg:grid-cols-2 lg:gap-12">
          <section aria-labelledby="judul-bantuan" className="min-w-0 space-y-3">
            <h2 id="judul-bantuan" className="text-lg font-bold text-gray-900">Pertanyaan umum</h2>
            <div className="divide-y divide-primary/20">
              <details className="py-1">
                <summary className="min-h-[44px] cursor-pointer rounded py-3 font-semibold text-gray-900 focus-visible:outline-2 focus-visible:outline-primary">Apakah perlu membuat akun?</summary>
                <p className="pb-3 text-sm text-gray-700 leading-relaxed">Tidak. Anda dapat mengirim aduan dan melihat statusnya tanpa login.</p>
              </details>
              <details className="py-1">
                <summary className="min-h-[44px] cursor-pointer rounded py-3 font-semibold text-gray-900 focus-visible:outline-2 focus-visible:outline-primary">Apa yang dapat dilaporkan?</summary>
                <p className="pb-3 text-sm text-gray-700 leading-relaxed">TPS yang belum diangkut atau sampahnya meluber. Pilih lokasi TPS yang tersedia dan sertakan foto kondisi sebenarnya.</p>
              </details>
              <details className="py-1">
                <summary className="min-h-[44px] cursor-pointer rounded py-3 font-semibold text-gray-900 focus-visible:outline-2 focus-visible:outline-primary">Bagaimana melihat tindak lanjut?</summary>
                <p className="pb-3 text-sm text-gray-700 leading-relaxed">Buka Cek Status Aduan, lalu cari nomor laporan atau nama TPS untuk melihat status dan tanggapan publik petugas.</p>
              </details>
            </div>
          </section>

          <section aria-labelledby="judul-kontak" className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
            <h2 id="judul-kontak" className="text-lg font-bold text-gray-900">Kontak DLH Kuningan</h2>
            <address className="not-italic text-sm text-gray-700 leading-relaxed space-y-3">
              <p>Jl. Moch. Yamin No. 27, Babakanreuma, Kec. Jalaksana, Kabupaten Kuningan, Jawa Barat 45554</p>
              <p>Pelayanan kantor: Senin–Jumat, 07.30–16.00 WIB</p>
              <a href="mailto:dlh@kuningankab.go.id" className="inline-flex min-h-[44px] items-center rounded font-semibold text-primary-dark underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary">dlh@kuningankab.go.id</a>
            </address>
          </section>
        </div>
      </main>

      <footer className="border-t border-primary/20">
        <p className="max-w-screen-xl mx-auto px-4 py-5 text-xs text-gray-600 sm:px-6 lg:px-8">
          © 2026 Kelompok KP 16 UNIKU · Dinas Lingkungan Hidup Kabupaten Kuningan
        </p>
      </footer>
    </div>
  );
}
