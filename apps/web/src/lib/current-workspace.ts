'use client';

import type { Workspace } from '@orbit/contracts';
import { createContext, useContext } from 'react';

/** Diisi oleh WorkspaceShell. */
export const WorkspaceContext = createContext<Workspace | null>(null);

/** Workspace yang sedang dibuka, termasuk peran pengguna di dalamnya. */
export function useCurrentWorkspace(): Workspace {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) {
    throw new Error('useCurrentWorkspace harus dipakai di dalam WorkspaceShell');
  }
  return workspace;
}
