import { Alert } from '@/components/ui/Alert';

export function SopirQueryError({ message, href }: { message: string; href: string }) {
  return (
    <Alert type="error" title="Data Gagal Dimuat">
      <p>{message} Periksa koneksi internet, lalu coba lagi. Hubungi admin jika masalah berlanjut.</p>
      <a href={href} className="mt-2 inline-flex min-h-[44px] items-center font-semibold underline focus-visible:outline-2 focus-visible:outline-primary">
        Coba lagi
      </a>
    </Alert>
  );
}
