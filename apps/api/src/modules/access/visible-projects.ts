import { canSeeAllProjects } from '@orbit/contracts';
import { and, eq, inArray } from 'drizzle-orm';
import type { Database } from '../../database/database.module.js';
import { projectMembers, projects } from '../../database/schema/index.js';
import type { WorkspaceAccess } from './access.service.js';

/**
 * Syarat `where` untuk kueri yang membaca banyak proyek sekaligus. Aturannya
 * ditulis sekali di sini, agar daftar, pencarian, dan dashboard selalu sama.
 */
export function isVisibleProject(db: Database, { userId, workspaceId, role }: WorkspaceAccess) {
  const followedProjects = db
    .select({ id: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, userId));

  return and(
    eq(projects.workspaceId, workspaceId),
    canSeeAllProjects(role) ? undefined : inArray(projects.id, followedProjects),
  );
}
