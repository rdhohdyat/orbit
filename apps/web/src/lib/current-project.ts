'use client';

import type { Project, Workspace } from '@orbit/contracts';
import { createContext, useContext } from 'react';

interface CurrentProject {
  workspace: Workspace;
  project: Project;
  /** Proyek arsip hanya bisa dibaca. */
  isReadOnly: boolean;
}

/** Diisi oleh ProjectShell. */
export const ProjectContext = createContext<CurrentProject | null>(null);

export function useCurrentProject(): CurrentProject {
  const current = useContext(ProjectContext);
  if (!current) {
    throw new Error('useCurrentProject harus dipakai di dalam ProjectShell');
  }
  return current;
}

/** Alamat halaman di dalam proyek yang sedang dibuka. */
export function useProjectHref(page: string): string {
  const { workspace, project } = useCurrentProject();
  return `/w/${workspace.id}/p/${project.id}/${page}`;
}
