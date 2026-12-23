import type { Metadata } from 'next';
import { InvalidLink } from '@/components/auth/invalid-link';
import { InvitationResponse } from '@/components/auth/invitation-response';

export const metadata: Metadata = {
  title: 'Undangan · Orbit',
  // Alamat halaman ini memuat token, jadi jangan diteruskan ke situs lain.
  referrer: 'no-referrer',
};

export default async function InvitationPage({ searchParams }: PageProps<'/invitation'>) {
  const { token } = await searchParams;
  return typeof token === 'string' && token ? (
    <InvitationResponse token={token} />
  ) : (
    <InvalidLink />
  );
}
