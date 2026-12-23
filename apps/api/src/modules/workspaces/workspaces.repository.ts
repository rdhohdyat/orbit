import { Inject, Injectable } from '@nestjs/common';
import type { Member, UpdateWorkspaceInput, Workspace, WorkspaceRole } from '@orbit/contracts';
import { and, asc, eq } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { users, workspaceMembers, workspaces } from '../../database/schema/index.js';

const workspaceColumns = {
  id: workspaces.id,
  name: workspaces.name,
  timezone: workspaces.timezone,
};

@Injectable()
export class WorkspacesRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async create(name: string, executor: DatabaseExecutor): Promise<Omit<Workspace, 'role'>> {
    const [workspace] = await executor
      .insert(workspaces)
      .values({ name })
      .returning(workspaceColumns);
    if (!workspace) {
      throw new Error('Database tidak mengembalikan workspace baru');
    }
    return workspace;
  }

  async addMember(
    data: { workspaceId: string; userId: string; role: WorkspaceRole },
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor.insert(workspaceMembers).values(data);
  }

  async listForUser(userId: string): Promise<Workspace[]> {
    return this.db
      .select({ ...workspaceColumns, role: workspaceMembers.role })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
      .where(eq(workspaceMembers.userId, userId))
      .orderBy(asc(workspaces.name), asc(workspaces.id));
  }

  async findForUser(workspaceId: string, userId: string): Promise<Workspace | undefined> {
    const [workspace] = await this.db
      .select({ ...workspaceColumns, role: workspaceMembers.role })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
      .where(and(eq(workspaceMembers.userId, userId), eq(workspaces.id, workspaceId)));
    return workspace;
  }

  async update(workspaceId: string, input: UpdateWorkspaceInput): Promise<void> {
    await this.db.update(workspaces).set(input).where(eq(workspaces.id, workspaceId));
  }

  async listMembers(workspaceId: string): Promise<Member[]> {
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
}
