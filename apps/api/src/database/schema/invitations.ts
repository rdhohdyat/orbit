import { sql } from 'drizzle-orm';
import { index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const invitationStatus = pgEnum('invitation_status', [
  'pending',
  'accepted',
  'declined',
  'cancelled',
]);

// Tanpa `owner`, sehingga database pun menolak undangan sebagai Owner.
export const invitationRole = pgEnum('invitation_role', ['admin', 'member']);

export const invitations = pgTable(
  'invitations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: invitationRole('role').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    status: invitationStatus('status').notNull().default('pending'),
    invitedBy: uuid('invited_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('invitations_workspace_created_idx').on(table.workspaceId, table.createdAt),
    // Satu email hanya punya satu undangan yang menunggu jawaban per workspace.
    uniqueIndex('invitations_one_pending')
      .on(table.workspaceId, table.email)
      .where(sql`${table.status} = 'pending'`),
  ],
);
