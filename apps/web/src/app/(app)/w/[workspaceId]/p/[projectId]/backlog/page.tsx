import type { Metadata } from 'next';
import { BacklogPage } from '@/components/issue/backlog-page';

export const metadata: Metadata = { title: 'Backlog · Orbit' };

export default function Page() {
  return <BacklogPage />;
}
