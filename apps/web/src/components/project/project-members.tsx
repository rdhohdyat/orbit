'use client';

import type { Member } from '@orbit/contracts';
import { FormError } from '@/components/form-message';
import { MemberList } from '@/components/member-list';
import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useCurrentWorkspace } from '@/components/workspace/workspace-shell';
import { useChangeProjectMember, useProjectMembers } from '@/lib/projects';
import { useWorkspaceMembers } from '@/lib/workspaces';

export function ProjectMembers({ projectId, canEdit }: { projectId: string; canEdit: boolean }) {
  const workspace = useCurrentWorkspace();
  const members = useProjectMembers(workspace.id, projectId);
  const change = useChangeProjectMember(workspace.id, projectId);

  return (
    <section aria-labelledby="project-members-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="project-members-heading" className="font-semibold">
          Anggota proyek
        </h2>
        <p className="text-sm text-muted-foreground">
          Owner dan Admin selalu bisa membuka semua proyek.
        </p>
      </div>
      <QueryState query={members}>
        {(items) => (
          <>
            {items.length > 0 ? (
              <MemberList
                members={items}
                renderAction={
                  canEdit
                    ? (member) => (
                        <Button
                          variant="ghost"
                          disabled={change.isPending}
                          aria-label={`Keluarkan ${member.name} dari proyek`}
                          onClick={() => change.mutate({ userId: member.userId, isMember: false })}
                        >
                          Keluarkan
                        </Button>
                      )
                    : undefined
                }
              />
            ) : (
              <p className="text-sm text-muted-foreground">Belum ada anggota.</p>
            )}
            {canEdit && (
              <AddMember
                projectMembers={items}
                isPending={change.isPending}
                onAdd={(userId) => change.mutate({ userId, isMember: true })}
              />
            )}
          </>
        )}
      </QueryState>
      <FormError error={change.error} />
    </section>
  );
}

interface AddMemberProps {
  projectMembers: Member[];
  isPending: boolean;
  onAdd: (userId: string) => void;
}

function AddMember({ projectMembers, isPending, onAdd }: AddMemberProps) {
  const workspace = useCurrentWorkspace();
  const workspaceMembers = useWorkspaceMembers(workspace.id);
  const joinedIds = new Set(projectMembers.map((member) => member.userId));
  const candidates = workspaceMembers.data?.filter(
    (member) => member.role === 'member' && !joinedIds.has(member.userId),
  );

  if (!candidates || candidates.length === 0) {
    return null;
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onAdd(String(new FormData(event.currentTarget).get('userId')));
      }}
      className="flex gap-2"
    >
      <NativeSelect name="userId" aria-label="Anggota workspace" className="flex-1 [&>select]:h-9">
        {candidates.map((member) => (
          <NativeSelectOption key={member.userId} value={member.userId}>
            {member.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <Button type="submit" variant="outline" size="lg" disabled={isPending}>
        Tambahkan
      </Button>
    </form>
  );
}
