'use client';

import { canManageMembers } from '@orbit/contracts';
import { MemberList } from '@/components/member-list';
import { QueryState } from '@/components/query-state';
import { LeaveWorkspace } from '@/components/workspace/leave-workspace';
import { MemberMenu } from '@/components/workspace/member-menu';
import { WorkspaceInvitations } from '@/components/workspace/workspace-invitations';
import { WorkspacePage } from '@/components/workspace/workspace-page';
import { useCurrentUser } from '@/lib/current-user';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { useWorkspaceMembers } from '@/lib/workspaces';

export function WorkspaceMembers() {
  const workspace = useCurrentWorkspace();
  const { data: user } = useCurrentUser();
  const members = useWorkspaceMembers(workspace.id);
  const canManage = canManageMembers(workspace.role);

  return (
    <WorkspacePage title="Anggota">
      <div className="space-y-10">
        <QueryState query={members}>
          {(items) => (
            <MemberList
              members={items}
              renderAction={(member) =>
                canManage && member.role !== 'owner' && member.userId !== user?.id ? (
                  <MemberMenu member={member} />
                ) : null
              }
            />
          )}
        </QueryState>
        {canManage && <WorkspaceInvitations />}
        <LeaveWorkspace />
      </div>
    </WorkspacePage>
  );
}
