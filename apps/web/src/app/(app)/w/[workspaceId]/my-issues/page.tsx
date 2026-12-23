import type { Metadata } from 'next';
import { MyIssuesPage } from '@/components/issue/my-issues-page';

export const metadata: Metadata = { title: 'Issue saya · Orbit' };

export default function Page() {
  return <MyIssuesPage />;
}
