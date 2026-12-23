import type { Metadata } from 'next';
import { InvalidLink } from '@/components/auth/invalid-link';
import { VerifyEmail } from '@/components/auth/verify-email';

export const metadata: Metadata = {
  title: 'Verifikasi email · Orbit',
  // Alamat halaman ini memuat token, jadi jangan diteruskan ke situs lain.
  referrer: 'no-referrer',
};

export default async function VerifyEmailPage({ searchParams }: PageProps<'/verify-email'>) {
  const { token } = await searchParams;
  return typeof token === 'string' && token ? <VerifyEmail token={token} /> : <InvalidLink />;
}
