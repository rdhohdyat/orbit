import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { repositoryConnections } from '../../database/schema/index.js';

export type ActiveConnection = typeof repositoryConnections.$inferSelect;

/** AccessService sudah memastikan proyeknya berada di workspace yang diminta. */
@Injectable()
export class RepositoryConnectionsRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findActive(
    projectId: string,
    executor: DatabaseExecutor = this.db,
  ): Promise<ActiveConnection | undefined> {
    const [connection] = await executor
      .select()
      .from(repositoryConnections)
      .where(isActiveIn(projectId));
    return connection;
  }

  /** Mengembalikan false jika repositori sudah terhubung ke proyek lain. */
  async create(
    data: typeof repositoryConnections.$inferInsert,
    executor: DatabaseExecutor,
  ): Promise<boolean> {
    const created = await executor
      .insert(repositoryConnections)
      .values(data)
      .onConflictDoNothing()
      .returning({ id: repositoryConnections.id });
    return created.length > 0;
  }

  async disconnect(projectId: string): Promise<void> {
    await this.db
      .update(repositoryConnections)
      .set({ status: 'disconnected' })
      .where(isActiveIn(projectId));
  }
}

function isActiveIn(projectId: string) {
  return and(
    eq(repositoryConnections.projectId, projectId),
    eq(repositoryConnections.status, 'active'),
  );
}
