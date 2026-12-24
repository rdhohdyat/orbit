import { Inject, Injectable } from '@nestjs/common';
import { and, eq, lte } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { githubAuthorizations, githubIdentities } from '../../database/schema/index.js';

export type GithubIdentity = typeof githubIdentities.$inferSelect;
type StoredTokens = Pick<GithubIdentity, 'accessToken' | 'accessTokenExpiresAt' | 'refreshToken'>;

@Injectable()
export class GithubIdentitiesRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async find(userId: string): Promise<GithubIdentity | undefined> {
    const [identity] = await this.db
      .select()
      .from(githubIdentities)
      .where(eq(githubIdentities.userId, userId));
    return identity;
  }

  /** Pengguna Orbit yang menautkan akun GitHub ini. */
  async findUserId(githubUserId: number, executor: DatabaseExecutor): Promise<string | undefined> {
    const [identity] = await executor
      .select({ userId: githubIdentities.userId })
      .from(githubIdentities)
      .where(eq(githubIdentities.githubUserId, githubUserId));
    return identity?.userId;
  }

  /** Permintaan lain yang membutuhkan baris ini menunggu sampai transaksi selesai. */
  async lock(userId: string, executor: DatabaseExecutor): Promise<GithubIdentity | undefined> {
    const [identity] = await executor
      .select()
      .from(githubIdentities)
      .where(eq(githubIdentities.userId, userId))
      .for('update');
    return identity;
  }

  /** Mengembalikan false jika akun GitHub itu milik pengguna Orbit lain. */
  async create(
    data: typeof githubIdentities.$inferInsert,
    executor: DatabaseExecutor,
  ): Promise<boolean> {
    const created = await executor
      .insert(githubIdentities)
      .values(data)
      .onConflictDoNothing()
      .returning({ userId: githubIdentities.userId });
    return created.length > 0;
  }

  async saveTokens(
    userId: string,
    tokens: StoredTokens,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor.update(githubIdentities).set(tokens).where(eq(githubIdentities.userId, userId));
  }

  async delete(userId: string, executor: DatabaseExecutor = this.db): Promise<void> {
    await executor.delete(githubIdentities).where(eq(githubIdentities.userId, userId));
  }

  /** Token yang sudah diganti permintaan lain tidak ikut terhapus. */
  async deleteIfUnchanged({ userId, accessToken }: GithubIdentity): Promise<boolean> {
    const deleted = await this.db
      .delete(githubIdentities)
      .where(
        and(eq(githubIdentities.userId, userId), eq(githubIdentities.accessToken, accessToken)),
      )
      .returning({ userId: githubIdentities.userId });
    return deleted.length > 0;
  }

  async createAuthorization(data: typeof githubAuthorizations.$inferInsert): Promise<void> {
    await this.db.insert(githubAuthorizations).values(data);
  }

  async deleteExpiredAuthorizations(now: Date): Promise<void> {
    await this.db.delete(githubAuthorizations).where(lte(githubAuthorizations.expiresAt, now));
  }

  /** Membaca sekaligus menghapus, jadi satu `state` tidak bisa dipakai dua kali. */
  async takeAuthorization(stateHash: string, sessionId: string) {
    const [authorization] = await this.db
      .delete(githubAuthorizations)
      .where(
        and(
          eq(githubAuthorizations.stateHash, stateHash),
          eq(githubAuthorizations.sessionId, sessionId),
        ),
      )
      .returning();
    return authorization;
  }
}
