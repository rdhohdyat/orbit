import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, lte, ne } from 'drizzle-orm';
import type { CurrentUser } from '@orbit/contracts';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { sessions, users } from '../../database/schema/index.js';

export interface ActiveSession {
  id: string;
  expiresAt: Date;
  user: CurrentUser;
}

@Injectable()
export class SessionsRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async create(data: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void> {
    await this.db.insert(sessions).values(data);
  }

  async findActive(tokenHash: string, now: Date): Promise<ActiveSession | undefined> {
    const [session] = await this.db
      .select({
        id: sessions.id,
        expiresAt: sessions.expiresAt,
        user: { id: users.id, email: users.email, name: users.name },
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)));
    return session;
  }

  async extend(id: string, expiresAt: Date): Promise<void> {
    await this.db.update(sessions).set({ expiresAt }).where(eq(sessions.id, id));
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }

  async deleteExpired(userId: string, now: Date): Promise<void> {
    await this.db
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), lte(sessions.expiresAt, now)));
  }

  async deleteAll(userId: string, executor: DatabaseExecutor): Promise<void> {
    await executor.delete(sessions).where(eq(sessions.userId, userId));
  }

  async deleteOthers(
    userId: string,
    keepSessionId: string,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), ne(sessions.id, keepSessionId)));
  }
}
