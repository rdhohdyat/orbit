import type { Metadata } from 'next';
import { WorkspaceMembers } from '@/components/workspace/workspace-members';

export const metadata: Metadata = { title: 'Anggota · Orbit' };

export default function MembersPage() {
  return <WorkspaceMembers />;
}
