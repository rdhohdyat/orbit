import type { Metadata } from 'next';
import { InvalidLink } from '@/components/auth/invalid-link';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';

export const metadata: Metadata = {
  title: 'Password baru · Orbit',
  // Alamat halaman ini memuat token, jadi jangan diteruskan ke situs lain.
  referrer: 'no-referrer',
};

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const { token } = await searchParams;
  return typeof token === 'string' && token ? <ResetPasswordForm token={token} /> : <InvalidLink />;
}
