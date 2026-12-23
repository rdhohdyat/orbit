'use client';

import type { Workspace } from '@orbit/contracts';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { AppHeader } from '@/components/app-header';
import { Initials } from '@/components/initials';
import { QueryState } from '@/components/query-state';
import { CreateWorkspaceForm } from '@/components/workspace/create-workspace-form';
import { ROLE_LABELS } from '@/lib/labels';
import { useWorkspaces } from '@/lib/workspaces';

export function WorkspaceList() {
  const workspaces = useWorkspaces();

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-lg space-y-10 px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Workspace Anda</h1>
        <QueryState query={workspaces}>
          {(items) => (
            <>
              {items.length > 0 ? (
                <ul className="divide-y rounded-xl border">
                  {items.map((workspace) => (
                    <WorkspaceItem key={workspace.id} workspace={workspace} />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Anda belum punya workspace. Buat satu untuk mulai mencatat pekerjaan.
                </p>
              )}
              <CreateWorkspaceForm />
            </>
          )}
        </QueryState>
      </main>
    </>
  );
}

function WorkspaceItem({ workspace }: { workspace: Workspace }) {
  return (
    <li>
      <Link
        href={`/w/${workspace.id}`}
        className="flex items-center gap-3 px-4 py-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Initials name={workspace.name} className="rounded-lg" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{workspace.name}</span>
          <span className="block text-sm text-muted-foreground">{ROLE_LABELS[workspace.role]}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
      </Link>
    </li>
  );
}
