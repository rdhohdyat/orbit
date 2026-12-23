import { and, ne, sql } from 'drizzle-orm';
import { issues, workspaces } from '../../database/schema/index.js';

/** "Hari ini" mengikuti zona waktu workspace. Kuerinya harus memuat tabel workspaces. */
export const today = sql`(now() at time zone ${workspaces.timezone})::date`;

/** Issue tanpa tenggat dan issue yang selesai tidak pernah terlambat. */
export const isOverdue = and(ne(issues.status, 'done'), sql`${issues.dueDate} < ${today}`);
