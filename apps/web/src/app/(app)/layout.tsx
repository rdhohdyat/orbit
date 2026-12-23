import type { ReactNode } from 'react';
import { RequireUser } from '@/components/auth/require-user';

export default function AppLayout({ children }: { children: ReactNode }) {
  return <RequireUser>{children}</RequireUser>;
}
