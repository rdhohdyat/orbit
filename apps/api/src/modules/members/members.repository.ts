import { Inject, Injectable } from '@nestjs/common';
import type { Member, WorkspaceRole } from '@orbit/contracts';
import { and, asc, eq, inArray, notExists, sql } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import {
  issues,
  projectMembers,
  projects,
  users,
  workspaceMembers,
} from '../../database/schema/index.js';

@Injectable()
export class MembersRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async list(workspaceId: string): Promise<Member[]> {
    return this.db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
        role: workspaceMembers.role,
      })
      .from(workspaceMembers)
      .innerJoin(users, eq(users.id, workspaceMembers.userId))
      .where(eq(workspaceMembers.workspaceId, workspaceId))
      .orderBy(asc(users.name), asc(users.id));
  }

  async updateRole(
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .update(workspaceMembers)
      .set({ role })
      .where(
        and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)),
      );
  }

  /** Keanggotaan proyeknya ikut terhapus lewat foreign key. */
  async remove(workspaceId: string, userId: string, executor: DatabaseExecutor): Promise<void> {
    await executor
      .delete(workspaceMembers)
      .where(
        and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)),
      );
  }

  /**
   * Mengunci semua proyek, agar tidak ada issue yang ditugaskan ke orang ini
   * selagi aksesnya dicabut. Urutan tetap mencegah dua transaksi saling menunggu.
   */
  async lockProjects(workspaceId: string, executor: DatabaseExecutor): Promise<void> {
    await executor
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.workspaceId, workspaceId))
      .orderBy(asc(projects.id))
      .for('update');
  }

  /** Mengosongkan penanggung jawab di proyek yang tidak diikuti orang ini. */
  async unassignOutsideProjects(
    workspaceId: string,
    userId: string,
    executor: DatabaseExecutor,
  ): Promise<void> {
    const workspaceProjects = executor
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.workspaceId, workspaceId));
    const membership = executor
      .select({ projectId: projectMembers.projectId })
      .from(projectMembers)
      .where(
        and(eq(projectMembers.projectId, issues.projectId), eq(projectMembers.userId, userId)),
      );

    await executor
      .update(issues)
      .set({ assigneeId: null, version: sql`${issues.version} + 1` })
      .where(
        and(
          eq(issues.assigneeId, userId),
          inArray(issues.projectId, workspaceProjects),
          notExists(membership),
        ),
      );
  }
}
