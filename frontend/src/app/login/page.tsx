import { Metadata } from 'next';
import { Card } from '@/components/ui/Card';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = {
  title: 'Masuk Staf | SILAPOR SAMPAH DLH Kuningan',
  description: 'Portal masuk staf operasional, pimpinan, dan administrator SILAPOR SAMPAH DLH Kabupaten Kuningan.',
};

export default function LoginPage() {
  return (
    <main className="min-h-dvh flex flex-col justify-center items-center px-4 py-8 sm:py-12">
      <Card padding="none" className="w-full max-w-sm p-4 sm:p-6 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-primary-dark tracking-tight">
            Masuk Staf
          </h1>
          <p className="text-base text-gray-600">
            Gunakan akun staf DLH untuk masuk.
          </p>
        </div>

        <LoginForm />
      </Card>
    </main>
  );
}
