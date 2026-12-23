import type { Metadata } from 'next';
import { ReportList } from '@/components/sprint/report-list';

export const metadata: Metadata = { title: 'Laporan · Orbit' };

export default function Page() {
  return <ReportList />;
}
