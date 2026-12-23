import type { Metadata } from 'next';
import { BoardPage } from '@/components/issue/board-page';

export const metadata: Metadata = { title: 'Board · Orbit' };

export default function Page() {
  return <BoardPage />;
}
