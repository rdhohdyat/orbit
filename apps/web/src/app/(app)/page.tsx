import type { Metadata } from 'next';
import { AccountSettings } from '@/components/account/account-settings';

export const metadata: Metadata = { title: 'Akun · Orbit' };

// Sementara menampilkan akun. Daftar workspace menggantikannya di tahap berikutnya.
export default function HomePage() {
  return <AccountSettings />;
}
