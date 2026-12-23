'use client';

import { MemberList } from '@/components/member-list';
import { QueryState } from '@/components/query-state';
import { WorkspacePage } from '@/components/workspace/workspace-page';
import { useCurrentWorkspace } from '@/components/workspace/workspace-shell';
import { useWorkspaceMembers } from '@/lib/workspaces';

export function WorkspaceMembers() {
  const workspace = useCurrentWorkspace();
  const members = useWorkspaceMembers(workspace.id);

  return (
    <WorkspacePage title="Anggota">
      <QueryState query={members}>{(items) => <MemberList members={items} />}</QueryState>
    </WorkspacePage>
  );
}
