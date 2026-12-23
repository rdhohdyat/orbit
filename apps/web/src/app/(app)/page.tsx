import type { Metadata } from 'next';
import { WorkspaceList } from '@/components/workspace/workspace-list';

export const metadata: Metadata = { title: 'Workspace · Orbit' };

export default function HomePage() {
  return <WorkspaceList />;
}
