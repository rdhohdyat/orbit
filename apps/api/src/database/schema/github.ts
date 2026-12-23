import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { projects } from './projects.js';
import { sessions } from './sessions.js';
import { users } from './users.js';

/** Permintaan menautkan akun yang sedang berjalan. Dihapus begitu dipakai. */
export const githubAuthorizations = pgTable(
  'github_authorizations',
  {
    stateHash: text('state_hash').primaryKey(),
    /** Hanya sesi yang memulai yang boleh menyelesaikannya. */
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    codeVerifier: text('code_verifier').notNull(),
    returnTo: text('return_to').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('github_authorizations_session_idx').on(table.sessionId)],
);

/** Satu akun Orbit hanya bertaut ke satu akun GitHub, dan sebaliknya. */
export const githubIdentities = pgTable('github_identities', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  /** ID dari GitHub bisa melebihi batas integer. */
  githubUserId: bigint('github_user_id', { mode: 'number' }).notNull().unique(),
  login: text('login').notNull(),
  /** Kedua token disimpan dalam bentuk terenkripsi. */
  accessToken: text('access_token').notNull(),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }).notNull(),
  refreshToken: text('refresh_token').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const connectionStatus = pgEnum('repository_connection_status', [
  'active',
  'revoked',
  'disconnected',
]);

export const repositoryConnections = pgTable(
  'repository_connections',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    installationId: bigint('installation_id', { mode: 'number' }).notNull(),
    repositoryId: bigint('repository_id', { mode: 'number' }).notNull(),
    fullName: text('full_name').notNull(),
    defaultBranch: text('default_branch').notNull(),
    status: connectionStatus('status').notNull().default('active'),
    automationEnabled: boolean('automation_enabled').notNull().default(false),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Koneksi lama tetap disimpan, jadi aturan unik hanya berlaku untuk yang aktif.
    uniqueIndex('repository_connections_one_per_project')
      .on(table.projectId)
      .where(sql`${table.status} = 'active'`),
    uniqueIndex('repository_connections_one_per_repository')
      .on(table.repositoryId)
      .where(sql`${table.status} = 'active'`),
  ],
);
