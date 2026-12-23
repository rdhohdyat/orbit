import { Inject, Injectable } from '@nestjs/common';
import type { AssignableRole, ReceivedInvitation } from '@orbit/contracts';
import { and, asc, count, eq, gt } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { invitations, users, workspaceMembers, workspaces } from '../../database/schema/index.js';

const invitationColumns = {
  id: invitations.id,
  email: invitations.email,
  role: invitations.role,
  expiresAt: invitations.expiresAt,
};

export interface InvitationRow {
  id: string;
  email: string;
  role: AssignableRole;
  expiresAt: Date;
}

@Injectable()
export class InvitationsRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async create(
    data: typeof invitations.$inferInsert,
    executor: DatabaseExecutor,
  ): Promise<InvitationRow> {
    const [invitation] = await executor
      .insert(invitations)
      .values(data)
      .returning(invitationColumns);
    if (!invitation) {
      throw new Error('Database tidak mengembalikan undangan baru');
    }
    return invitation;
  }

  async listPending(workspaceId: string): Promise<InvitationRow[]> {
    return this.db
      .select(invitationColumns)
      .from(invitations)
      .where(and(eq(invitations.workspaceId, workspaceId), eq(invitations.status, 'pending')))
      .orderBy(asc(invitations.email));
  }

  async findPending(
    workspaceId: string,
    invitationId: string,
    executor: DatabaseExecutor,
  ): Promise<InvitationRow | undefined> {
    const [invitation] = await executor
      .select(invitationColumns)
      .from(invitations)
      .where(
        and(
          eq(invitations.id, invitationId),
          eq(invitations.workspaceId, workspaceId),
          eq(invitations.status, 'pending'),
        ),
      );
    return invitation;
  }

  async countCreatedAfter(
    workspaceId: string,
    time: Date,
    executor: DatabaseExecutor,
  ): Promise<number> {
    const [row] = await executor
      .select({ total: count() })
      .from(invitations)
      .where(and(eq(invitations.workspaceId, workspaceId), gt(invitations.createdAt, time)));
    return row?.total ?? 0;
  }

  async isWorkspaceMember(
    workspaceId: string,
    email: string,
    executor: DatabaseExecutor,
  ): Promise<boolean> {
    const rows = await executor
      .select({ userId: users.id })
      .from(workspaceMembers)
      .innerJoin(users, eq(users.id, workspaceMembers.userId))
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(users.email, email)));
    return rows.length > 0;
  }

  /** Mengembalikan `false` jika undangan sudah dijawab atau dibatalkan. */
  async cancel(workspaceId: string, invitationId: string): Promise<boolean> {
    const rows = await this.db
      .update(invitations)
      .set({ status: 'cancelled' })
      .where(
        and(
          eq(invitations.id, invitationId),
          eq(invitations.workspaceId, workspaceId),
          eq(invitations.status, 'pending'),
        ),
      )
      .returning({ id: invitations.id });
    return rows.length > 0;
  }

  async cancelForEmail(
    workspaceId: string,
    email: string,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .update(invitations)
      .set({ status: 'cancelled' })
      .where(
        and(
          eq(invitations.workspaceId, workspaceId),
          eq(invitations.email, email),
          eq(invitations.status, 'pending'),
        ),
      );
  }

  async cancelSentBy(
    workspaceId: string,
    userId: string,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .update(invitations)
      .set({ status: 'cancelled' })
      .where(
        and(
          eq(invitations.workspaceId, workspaceId),
          eq(invitations.invitedBy, userId),
          eq(invitations.status, 'pending'),
        ),
      );
  }

  async findByToken(
    tokenHash: string,
    now: Date,
    executor: DatabaseExecutor = this.db,
  ): Promise<ReceivedInvitation | undefined> {
    const [invitation] = await executor
      .select({
        workspaceId: workspaces.id,
        workspaceName: workspaces.name,
        inviterName: users.name,
        email: invitations.email,
        role: invitations.role,
      })
      .from(invitations)
      .innerJoin(workspaces, eq(workspaces.id, invitations.workspaceId))
      .innerJoin(users, eq(users.id, invitations.invitedBy))
      .where(
        and(
          eq(invitations.tokenHash, tokenHash),
          eq(invitations.status, 'pending'),
          gt(invitations.expiresAt, now),
        ),
      );
    return invitation;
  }

  /**
   * Menyimpan jawaban penerima. Semua syarat diperiksa di perintah SQL yang
   * sama, jadi satu token tidak bisa dipakai dua kali secara bersamaan.
   */
  async answer(
    data: { tokenHash: string; email: string; status: 'accepted' | 'declined'; now: Date },
    executor: DatabaseExecutor,
  ): Promise<{ workspaceId: string; role: AssignableRole } | undefined> {
    const [invitation] = await executor
      .update(invitations)
      .set({ status: data.status })
      .where(
        and(
          eq(invitations.tokenHash, data.tokenHash),
          eq(invitations.email, data.email),
          eq(invitations.status, 'pending'),
          gt(invitations.expiresAt, data.now),
        ),
      )
      .returning({ workspaceId: invitations.workspaceId, role: invitations.role });
    return invitation;
  }
}
