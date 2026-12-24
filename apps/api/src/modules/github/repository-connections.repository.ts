import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, notInArray } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { projects, repositoryConnections } from '../../database/schema/index.js';

export type RepositoryConnectionRow = typeof repositoryConnections.$inferSelect;
export type LockedConnection = RepositoryConnectionRow & {
  projectKey: string;
  workspaceId: string;
};

/** AccessService sudah memastikan proyeknya berada di workspace yang diminta. */
@Injectable()
export class RepositoryConnectionsRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findActive(
    projectId: string,
    executor: DatabaseExecutor = this.db,
  ): Promise<RepositoryConnectionRow | undefined> {
    const [connection] = await executor
      .select()
      .from(repositoryConnections)
      .where(isActiveIn(projectId));
    return connection;
  }

  /** Koneksi baru hanya bisa dibuat setelah yang lama berhenti. */
  async findLatest(projectId: string): Promise<RepositoryConnectionRow | undefined> {
    const [connection] = await this.db
      .select()
      .from(repositoryConnections)
      .where(eq(repositoryConnections.projectId, projectId))
      .orderBy(desc(repositoryConnections.createdAt))
      .limit(1);
    return connection;
  }

  listActiveByInstallation(
    installationId: number,
    executor: DatabaseExecutor,
  ): Promise<{ id: string; repositoryId: number }[]> {
    return executor
      .select({ id: repositoryConnections.id, repositoryId: repositoryConnections.repositoryId })
      .from(repositoryConnections)
      .where(isActiveInstallation(installationId));
  }

  async findActiveById(id: string): Promise<RepositoryConnectionRow | undefined> {
    const [connection] = await this.db
      .select()
      .from(repositoryConnections)
      .where(isActiveConnection(id));
    return connection;
  }

  async lockActiveById(
    id: string,
    executor: DatabaseExecutor,
  ): Promise<LockedConnection | undefined> {
    const [row] = await executor
      .select({
        connection: repositoryConnections,
        projectKey: projects.key,
        workspaceId: projects.workspaceId,
      })
      .from(repositoryConnections)
      .innerJoin(projects, eq(projects.id, repositoryConnections.projectId))
      .where(isActiveConnection(id))
      .for('update', { of: repositoryConnections });
    return row && { ...row.connection, projectKey: row.projectKey, workspaceId: row.workspaceId };
  }

  async update(
    id: string,
    data: Partial<
      Pick<
        RepositoryConnectionRow,
        'fullName' | 'defaultBranch' | 'automationEnabled' | 'lastSyncedAt' | 'lastError'
      >
    >,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor.update(repositoryConnections).set(data).where(eq(repositoryConnections.id, id));
  }

  async revokeExcept(
    installationId: number,
    repositoryIds: number[],
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .update(repositoryConnections)
      .set({ status: 'revoked' })
      .where(
        and(
          isActiveInstallation(installationId),
          notInArray(repositoryConnections.repositoryId, repositoryIds),
        ),
      );
  }

  /** Mengembalikan undefined jika repositori sudah terhubung ke proyek lain. */
  async create(
    data: typeof repositoryConnections.$inferInsert,
    executor: DatabaseExecutor,
  ): Promise<RepositoryConnectionRow | undefined> {
    const [created] = await executor
      .insert(repositoryConnections)
      .values(data)
      .onConflictDoNothing()
      .returning();
    return created;
  }

  async disconnect(projectId: string): Promise<void> {
    await this.db
      .update(repositoryConnections)
      .set({ status: 'disconnected' })
      .where(isActiveIn(projectId));
  }
}

function isActiveConnection(id: string) {
  return and(eq(repositoryConnections.id, id), eq(repositoryConnections.status, 'active'));
}

function isActiveInstallation(installationId: number) {
  return and(
    eq(repositoryConnections.installationId, installationId),
    eq(repositoryConnections.status, 'active'),
  );
}

function isActiveIn(projectId: string) {
  return and(
    eq(repositoryConnections.projectId, projectId),
    eq(repositoryConnections.status, 'active'),
  );
}
