import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { users } from '../../database/schema/index.js';

export type User = typeof users.$inferSelect;
type NewUser = Pick<User, 'email' | 'name' | 'passwordHash'>;

@Injectable()
export class UsersRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findByEmail(email: string): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async findById(id: string): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    return user;
  }

  /**
   * Membuat akun, atau memperbarui pendaftaran yang belum diverifikasi.
   * Mengembalikan undefined jika email sudah dipakai akun terverifikasi.
   */
  async createOrReplaceUnverified(
    data: NewUser,
    executor: DatabaseExecutor,
  ): Promise<User | undefined> {
    const [user] = await executor
      .insert(users)
      .values(data)
      .onConflictDoUpdate({
        target: users.email,
        set: { name: data.name, passwordHash: data.passwordHash, updatedAt: new Date() },
        setWhere: isNull(users.emailVerifiedAt),
      })
      .returning();
    return user;
  }

  async markEmailVerified(id: string, executor: DatabaseExecutor): Promise<void> {
    await executor
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(and(eq(users.id, id), isNull(users.emailVerifiedAt)));
  }

  async updateName(id: string, name: string): Promise<User | undefined> {
    const [user] = await this.db.update(users).set({ name }).where(eq(users.id, id)).returning();
    return user;
  }

  async updatePassword(
    id: string,
    passwordHash: string,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor.update(users).set({ passwordHash }).where(eq(users.id, id));
  }
}
