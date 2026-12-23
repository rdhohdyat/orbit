import type { Metadata } from 'next';
import { DashboardPage } from '@/components/workspace/dashboard-page';

export const metadata: Metadata = { title: 'Dashboard · Orbit' };

export default function Page() {
  return <DashboardPage />;
}
