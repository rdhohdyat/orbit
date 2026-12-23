import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { workspaceMembers, workspaces } from './workspaces.js';

export const projectStatus = pgEnum('project_status', [
  'planning',
  'in_progress',
  'on_hold',
  'completed',
  'archived',
]);

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    status: projectStatus('status').notNull().default('planning'),
    startDate: date('start_date'),
    dueDate: date('due_date'),
    nextIssueNumber: integer('next_issue_number').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('projects_workspace_key').on(table.workspaceId, table.key),
    // Diperlukan sebagai sasaran foreign key dari project_members.
    unique('projects_id_workspace').on(table.id, table.workspaceId),
    check('projects_dates_in_order', sql`${table.dueDate} >= ${table.startDate}`),
  ],
);

/**
 * `workspaceId` disimpan lagi di sini agar database bisa menjamin bahwa proyek
 * dan anggotanya berada di workspace yang sama. Saat seseorang keluar dari
 * workspace, keanggotaan proyeknya ikut terhapus.
 */
export const projectMembers = pgTable(
  'project_members',
  {
    projectId: uuid('project_id').notNull(),
    userId: uuid('user_id').notNull(),
    workspaceId: uuid('workspace_id').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.userId] }),
    foreignKey({
      name: 'project_members_project_fk',
      columns: [table.projectId, table.workspaceId],
      foreignColumns: [projects.id, projects.workspaceId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'project_members_workspace_member_fk',
      columns: [table.workspaceId, table.userId],
      foreignColumns: [workspaceMembers.workspaceId, workspaceMembers.userId],
    }).onDelete('cascade'),
  ],
);
