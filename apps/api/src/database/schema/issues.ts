import { sql } from 'drizzle-orm';
import {
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { webhookEvents } from './github.js';
import { projects } from './projects.js';
import { users } from './users.js';

export const issueType = pgEnum('issue_type', ['feature', 'bug', 'task']);
export const issuePriority = pgEnum('issue_priority', ['low', 'medium', 'high', 'urgent']);
export const issueStatus = pgEnum('issue_status', [
  'backlog',
  'todo',
  'in_progress',
  'review',
  'done',
]);
export const transitionSource = pgEnum('issue_transition_source', [
  'manual',
  'sprint_start',
  'sprint_close',
  'github',
  'qa',
]);

export const issues = pgTable(
  'issues',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    type: issueType('type').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    status: issueStatus('status').notNull().default('backlog'),
    priority: issuePriority('priority').notNull().default('medium'),
    assigneeId: uuid('assignee_id').references(() => users.id, { onDelete: 'set null' }),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => users.id),
    dueDate: date('due_date'),
    /** Urutan di dalam kolom. Kartu baru cukup memakai nilai di antara tetangganya. */
    position: doublePrecision('position').notNull(),
    /** Naik setiap kali issue berubah, untuk mengenali perubahan yang bertabrakan. */
    version: integer('version').notNull().default(1),
    reproSteps: text('repro_steps').notNull().default(''),
    actualResult: text('actual_result').notNull().default(''),
    expectedResult: text('expected_result').notNull().default(''),
    acceptanceCriteria: text('acceptance_criteria').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    /** Issue yang dihapus tetap disimpan, tetapi tidak pernah ditampilkan. */
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    unique('issues_project_number').on(table.projectId, table.number),
    // Diperlukan sebagai sasaran foreign key dari issue_labels.
    unique('issues_id_project').on(table.id, table.projectId),
    index('issues_board_idx').on(table.projectId, table.status, table.position),
  ],
);

export const labels = pgTable(
  'labels',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
  },
  (table) => [
    // "Backend" dan "backend" dianggap label yang sama.
    uniqueIndex('labels_project_name').on(table.projectId, sql`lower(${table.name})`),
    unique('labels_id_project').on(table.id, table.projectId),
  ],
);

/** `projectId` menjamin label dan issue berasal dari proyek yang sama. */
export const issueLabels = pgTable(
  'issue_labels',
  {
    issueId: uuid('issue_id').notNull(),
    labelId: uuid('label_id').notNull(),
    projectId: uuid('project_id').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.issueId, table.labelId] }),
    foreignKey({
      name: 'issue_labels_issue_fk',
      columns: [table.issueId, table.projectId],
      foreignColumns: [issues.id, issues.projectId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'issue_labels_label_fk',
      columns: [table.labelId, table.projectId],
      foreignColumns: [labels.id, labels.projectId],
    }).onDelete('cascade'),
  ],
);

export const issueTransitions = pgTable(
  'issue_transitions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    fromStatus: issueStatus('from_status').notNull(),
    toStatus: issueStatus('to_status').notNull(),
    source: transitionSource('source').notNull().default('manual'),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id),
    reason: text('reason').notNull().default(''),
    /** Hanya diisi untuk perpindahan dari GitHub. */
    webhookEventId: uuid('webhook_event_id').references((): AnyPgColumn => webhookEvents.id, {
      onDelete: 'set null',
    }),
    // Bukan `now()`, karena waktunya sama untuk semua baris dalam satu transaksi.
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`clock_timestamp()`),
  },
  (table) => [
    index('issue_transitions_issue_idx').on(table.issueId, table.createdAt),
    // Satu push bisa memindahkan kartu dua tahap, tetapi tidak dua kali ke status yang sama.
    unique('issue_transitions_once_per_event').on(
      table.issueId,
      table.webhookEventId,
      table.toStatus,
    ),
  ],
);
