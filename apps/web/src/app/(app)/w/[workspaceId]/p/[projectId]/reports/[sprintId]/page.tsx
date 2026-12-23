import type { Metadata } from 'next';
import { SprintReport } from '@/components/sprint/sprint-report';

export const metadata: Metadata = { title: 'Laporan sprint · Orbit' };

export default async function Page({
  params,
}: PageProps<'/w/[workspaceId]/p/[projectId]/reports/[sprintId]'>) {
  const { sprintId } = await params;
  return <SprintReport sprintId={sprintId} />;
}
