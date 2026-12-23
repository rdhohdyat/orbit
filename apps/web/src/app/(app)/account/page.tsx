import type { Metadata } from 'next';
import { AccountSettings } from '@/components/account/account-settings';

export const metadata: Metadata = { title: 'Akun · Orbit' };

export default function AccountPage() {
  return <AccountSettings />;
}
