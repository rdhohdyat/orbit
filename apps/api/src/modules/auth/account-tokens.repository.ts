import { Injectable } from '@nestjs/common';
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../database/database.module.js';
import { accountTokens } from '../../database/schema/index.js';

export type AccountTokenType = (typeof accountTokens.$inferSelect)['type'];

@Injectable()
export class AccountTokensRepository {
  async create(
    data: { userId: string; type: AccountTokenType; tokenHash: string; expiresAt: Date },
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor.insert(accountTokens).values(data);
  }

  async deleteUnused(
    userId: string,
    type: AccountTokenType,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .delete(accountTokens)
      .where(
        and(
          eq(accountTokens.userId, userId),
          eq(accountTokens.type, type),
          isNull(accountTokens.usedAt),
        ),
      );
  }

  /**
   * Menandai token terpakai dan mengembalikan pemiliknya. Pemeriksaan dan
   * penandaan terjadi dalam satu perintah SQL, jadi dari dua permintaan
   * bersamaan hanya satu yang berhasil.
   */
  async consume(
    tokenHash: string,
    type: AccountTokenType,
    now: Date,
    executor: DatabaseExecutor,
  ): Promise<string | undefined> {
    const [token] = await executor
      .update(accountTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(accountTokens.tokenHash, tokenHash),
          eq(accountTokens.type, type),
          isNull(accountTokens.usedAt),
          gt(accountTokens.expiresAt, now),
        ),
      )
      .returning({ userId: accountTokens.userId });
    return token?.userId;
  }
}
