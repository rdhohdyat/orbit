import { Inject, Injectable } from '@nestjs/common';
import type { ProjectProgress } from '@orbit/contracts';
import { and, asc, count, eq, isNull, ne, sql } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import { issues, projects, workspaces } from '../../database/schema/index.js';
import type { WorkspaceAccess } from '../access/access.service.js';
import { isVisibleProject } from '../access/visible-projects.js';
import { isOverdue } from '../issues/issue-due-date.js';

@Injectable()
export class DashboardRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /** Database yang menghitung, jadi issue tidak perlu dikirim satu per satu. */
  async listProgress(access: WorkspaceAccess): Promise<ProjectProgress[]> {
    return (
      this.db
        .select({
          id: projects.id,
          key: projects.key,
          name: projects.name,
          status: projects.status,
          issueCount: count(issues.id),
          doneCount: sql`count(*) filter (where ${eq(issues.status, 'done')})`.mapWith(Number),
          overdueCount: sql`count(*) filter (where ${isOverdue})`.mapWith(Number),
        })
        .from(projects)
        .innerJoin(workspaces, eq(workspaces.id, projects.workspaceId))
        // Left join agar proyek yang belum punya issue tetap muncul.
        .leftJoin(issues, and(eq(issues.projectId, projects.id), isNull(issues.deletedAt)))
        .where(and(isVisibleProject(this.db, access), ne(projects.status, 'archived')))
        .groupBy(projects.id, workspaces.id)
        .orderBy(asc(projects.name), asc(projects.id))
    );
  }
}
