import type { ReactNode } from 'react';
import { WorkspaceShell } from '@/components/workspace/workspace-shell';

interface WorkspaceLayoutProps {
  params: Promise<{ workspaceId: string }>;
  children: ReactNode;
}

export default async function WorkspaceLayout({ params, children }: WorkspaceLayoutProps) {
  const { workspaceId } = await params;
  return (
    // `key` membuang semua keadaan tampilan saat pengguna berganti workspace.
    <WorkspaceShell key={workspaceId} workspaceId={workspaceId}>
      {children}
    </WorkspaceShell>
  );
}
