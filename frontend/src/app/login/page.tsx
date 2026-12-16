import { Metadata } from 'next';
import { Card } from '@/components/ui/Card';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = {
  title: 'Login Sistem | SILAPOR SAMPAH DLH Kuningan',
  description: 'Login Sistem SILAPOR SAMPAH untuk staf operasional, pimpinan, dan administrator DLH Kabupaten Kuningan.',
};

export default function LoginPage() {
  return (
    <main className="min-h-dvh bg-bg flex flex-col justify-center items-center px-4 py-8 sm:py-12">
      <Card padding="none" className="w-full max-w-sm p-4 sm:p-6 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-primary-dark tracking-tight">
            Login Sistem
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
