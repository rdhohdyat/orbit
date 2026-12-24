import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { issueStatus, issues } from './issues.js';
import { projects } from './projects.js';

export const sprintStatus = pgEnum('sprint_status', ['planned', 'active', 'closed']);
export const sprintScope = pgEnum('sprint_scope', ['initial', 'added']);

export const sprints = pgTable(
  'sprints',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    goal: text('goal').notNull().default(''),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    status: sprintStatus('status').notNull().default('planned'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('sprints_project_idx').on(table.projectId),
    // Hanya sprint aktif yang masuk index ini, jadi maksimal satu per proyek.
    uniqueIndex('sprints_one_active')
      .on(table.projectId)
      .where(sql`${table.status} = 'active'`),
    // Diperlukan sebagai sasaran foreign key dari sprint_issues.
    unique('sprints_id_project').on(table.id, table.projectId),
    check('sprints_dates_in_order', sql`${table.endDate} >= ${table.startDate}`),
  ],
);

/**
 * Keikutsertaan issue dalam sprint. Saat sprint ditutup, status akhir, kode, dan
 * judul disalin ke sini, sehingga laporan tidak ikut berubah bersama issue-nya.
 */
export const sprintIssues = pgTable(
  'sprint_issues',
  {
    sprintId: uuid('sprint_id').notNull(),
    issueId: uuid('issue_id').notNull(),
    /** Menjamin sprint dan issue berasal dari proyek yang sama. */
    projectId: uuid('project_id').notNull(),
    scope: sprintScope('scope').notNull(),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    finalStatus: issueStatus('final_status'),
    finalAwaitingQa: boolean('final_awaiting_qa').notNull().default(false),
    issueCodeSnapshot: text('issue_code_snapshot'),
    issueTitleSnapshot: text('issue_title_snapshot'),
  },
  (table) => [
    primaryKey({ columns: [table.sprintId, table.issueId] }),
    // Satu issue hanya ada di satu sprint yang belum ditutup.
    uniqueIndex('sprint_issues_one_open')
      .on(table.issueId)
      .where(sql`${table.releasedAt} is null`),
    foreignKey({
      name: 'sprint_issues_sprint_fk',
      columns: [table.sprintId, table.projectId],
      foreignColumns: [sprints.id, sprints.projectId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'sprint_issues_issue_fk',
      columns: [table.issueId, table.projectId],
      foreignColumns: [issues.id, issues.projectId],
    }).onDelete('cascade'),
  ],
);
