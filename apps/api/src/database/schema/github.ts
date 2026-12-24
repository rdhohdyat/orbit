import type { GithubReviewItem } from '@orbit/contracts';
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { WebhookPayload } from '../../modules/github/webhook-payload.js';
import { issues } from './issues.js';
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

export const webhookEventStatus = pgEnum('webhook_event_status', [
  'received',
  'processed',
  'ignored',
  'needs_review',
  'failed',
]);

/** Setiap pengiriman dari GitHub dicatat satu kali, walau dikirim ulang. */
export const webhookEvents = pgTable(
  'webhook_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    deliveryId: text('delivery_id').notNull().unique(),
    event: text('event').notNull(),
    action: text('action'),
    installationId: bigint('installation_id', { mode: 'number' }),
    repositoryId: bigint('repository_id', { mode: 'number' }),
    /** Kosong untuk pesan tentang instalasi, atau jika repositorinya tidak terhubung. */
    connectionId: uuid('connection_id').references(() => repositoryConnections.id, {
      onDelete: 'cascade',
    }),
    /** Hanya data yang dipakai worker. Dikosongkan setelah selesai. */
    payload: jsonb('payload').$type<WebhookPayload>(),
    /** Aktivitas yang menyebut lebih dari satu issue. */
    reviewItems: jsonb('review_items').$type<GithubReviewItem[]>().notNull().default([]),
    status: webhookEventStatus('status').notNull().default('received'),
    attempts: integer('attempts').notNull().default(0),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (table) => [
    index('webhook_events_connection_idx').on(table.connectionId, table.status, table.receivedAt),
  ],
);

export const pullRequestState = pgEnum('github_pull_request_state', [
  'draft',
  'open',
  'closed',
  'merged',
]);

export const reviewState = pgEnum('github_review_state', ['approved', 'changes_requested']);

export const githubPullRequests = pgTable(
  'github_pull_requests',
  {
    connectionId: uuid('connection_id')
      .notNull()
      .references(() => repositoryConnections.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    title: text('title').notNull(),
    url: text('url').notNull(),
    state: pullRequestState('state').notNull(),
    headBranch: text('head_branch').notNull(),
    headSha: text('head_sha').notNull(),
    mergeCommitSha: text('merge_commit_sha'),
    /** Nama pengguna GitHub yang diminta meninjau. */
    reviewers: text('reviewers').array().notNull(),
    reviewState: reviewState('review_state'),
    mergedAt: timestamp('merged_at', { withTimezone: true }),
    /** Dipakai untuk menolak data yang lebih lama daripada yang sudah tersimpan. */
    githubUpdatedAt: timestamp('github_updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.connectionId, table.number] })],
);

export const developmentLinkType = pgEnum('development_link_type', [
  'branch',
  'commit',
  'pull_request',
]);

export const issueDevelopmentLinks = pgTable(
  'issue_development_links',
  {
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    connectionId: uuid('connection_id').notNull(),
    type: developmentLinkType('type').notNull(),
    /** Nama branch, SHA commit, atau nomor PR. */
    externalKey: text('external_key').notNull(),
    title: text('title').notNull(),
    url: text('url').notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    // Diberi nama sendiri karena nama bawaannya melebihi batas PostgreSQL.
    primaryKey({
      name: 'issue_development_links_pk',
      columns: [table.issueId, table.connectionId, table.type, table.externalKey],
    }),
    foreignKey({
      name: 'issue_development_links_connection_fk',
      columns: [table.connectionId],
      foreignColumns: [repositoryConnections.id],
    }).onDelete('cascade'),
  ],
);

/** Hasil CI. Seluruh isinya diganti setiap kali PR-nya dibaca ulang dari GitHub. */
export const pullRequestChecks = pgTable(
  'pull_request_checks',
  {
    connectionId: uuid('connection_id').notNull(),
    pullRequestNumber: integer('pull_request_number').notNull(),
    /** ID dari GitHub. Namanya bisa kembar jika berasal dari aplikasi berbeda. */
    checkRunId: bigint('check_run_id', { mode: 'number' }).notNull(),
    headSha: text('head_sha').notNull(),
    name: text('name').notNull(),
    status: text('status').notNull(),
    conclusion: text('conclusion'),
    url: text('url'),
  },
  (table) => [
    // Diberi nama sendiri karena nama bawaannya melebihi batas PostgreSQL.
    primaryKey({
      name: 'pull_request_checks_pk',
      columns: [table.connectionId, table.pullRequestNumber, table.checkRunId],
    }),
    foreignKey({
      name: 'pull_request_checks_pull_request_fk',
      columns: [table.connectionId, table.pullRequestNumber],
      foreignColumns: [githubPullRequests.connectionId, githubPullRequests.number],
    }).onDelete('cascade'),
  ],
);

export const qaResult = pgEnum('qa_result', ['passed', 'failed']);

/** Keputusan penguji untuk satu versi. Versi yang sama hanya diputuskan sekali. */
export const qaResults = pgTable(
  'qa_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    connectionId: uuid('connection_id').notNull(),
    pullRequestNumber: integer('pull_request_number').notNull(),
    testedSha: text('tested_sha').notNull(),
    result: qaResult('result').notNull(),
    reason: text('reason').notNull().default(''),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('qa_results_once_per_version').on(table.issueId, table.testedSha),
    foreignKey({
      name: 'qa_results_pull_request_fk',
      columns: [table.connectionId, table.pullRequestNumber],
      foreignColumns: [githubPullRequests.connectionId, githubPullRequests.number],
    }).onDelete('cascade'),
  ],
);
