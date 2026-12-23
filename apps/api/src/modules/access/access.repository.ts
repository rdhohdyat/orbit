import { Inject, Injectable } from '@nestjs/common';
import type { ProjectStatus, WorkspaceRole } from '@orbit/contracts';
import { and, eq } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { projectMembers, projects, workspaceMembers } from '../../database/schema/index.js';

@Injectable()
export class AccessRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findRole(
    workspaceId: string,
    userId: string,
    executor: DatabaseExecutor = this.db,
  ): Promise<WorkspaceRole | undefined> {
    const [member] = await executor
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(
        and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)),
      );
    return member?.role;
  }

  async findProject(
    workspaceId: string,
    projectId: string,
    userId: string,
  ): Promise<{ status: ProjectStatus; isMember: boolean } | undefined> {
    const [project] = await this.db
      .select({ status: projects.status, memberId: projectMembers.userId })
      .from(projects)
      .leftJoin(
        projectMembers,
        and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, userId)),
      )
      .where(and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)));
    return project && { status: project.status, isMember: project.memberId !== null };
  }
}
