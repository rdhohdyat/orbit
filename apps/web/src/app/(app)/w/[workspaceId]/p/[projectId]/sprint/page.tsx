import type { Metadata } from 'next';
import { SprintPage } from '@/components/sprint/sprint-page';

export const metadata: Metadata = { title: 'Sprint · Orbit' };

export default function Page() {
  return <SprintPage />;
}
