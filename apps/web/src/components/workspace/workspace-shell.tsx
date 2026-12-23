'use client';

import type { ReactNode } from 'react';
import { QueryState, isAccessLost } from '@/components/query-state';
import { TextLink } from '@/components/text-link';
import { Sidebar } from '@/components/workspace/sidebar';
import { WorkspaceContext } from '@/lib/current-workspace';
import { useWorkspace } from '@/lib/workspaces';

/** Kerangka semua halaman workspace: sidebar di kiri dan isi halaman di kanan. */
export function WorkspaceShell({
  workspaceId,
  children,
}: {
  workspaceId: string;
  children: ReactNode;
}) {
  const query = useWorkspace(workspaceId);

  if (!query.data || isAccessLost(query.error)) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4">
        <QueryState query={query}>{() => null}</QueryState>
        <TextLink href="/">Ke daftar workspace</TextLink>
      </main>
    );
  }

  return (
    <WorkspaceContext value={query.data}>
      <div className="flex min-h-dvh">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r bg-sidebar lg:block">
          <Sidebar />
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </WorkspaceContext>
  );
}
