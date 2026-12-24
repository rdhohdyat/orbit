import { Inject, Injectable } from '@nestjs/common';
import type { IssueStatus, SprintScope } from '@orbit/contracts';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { issues, projects, sprintIssues, sprints } from '../../database/schema/index.js';

export interface SprintIssueRow {
  id: string;
  version: number;
  code: string;
  title: string;
  scope: SprintScope;
  status: IssueStatus;
}

export type ReportRow = Pick<SprintIssueRow, 'code' | 'title' | 'scope' | 'status'> & {
  isAwaitingQa: boolean;
};

const code = sql<string>`${projects.key} || '-' || ${issues.number}`;

/** Hubungan antara issue dan sprint. */
@Injectable()
export class SprintIssuesRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findActiveSprintId(
    projectId: string,
    executor: DatabaseExecutor,
  ): Promise<string | undefined> {
    const [sprint] = await executor
      .select({ id: sprints.id })
      .from(sprints)
      .where(and(eq(sprints.projectId, projectId), eq(sprints.status, 'active')));
    return sprint?.id;
  }

  async add(
    data: { projectId: string; sprintId: string; issueIds: string[]; scope: SprintScope },
    executor: DatabaseExecutor,
  ): Promise<void> {
    const { issueIds, ...fields } = data;
    await executor.insert(sprintIssues).values(issueIds.map((issueId) => ({ ...fields, issueId })));
  }

  /** Mengembalikan false jika issue tidak ada di sprint ini. */
  async remove(sprintId: string, issueId: string, executor: DatabaseExecutor): Promise<boolean> {
    const removed = await executor
      .delete(sprintIssues)
      .where(and(eq(sprintIssues.sprintId, sprintId), eq(sprintIssues.issueId, issueId)))
      .returning({ issueId: sprintIssues.issueId });
    return removed.length > 0;
  }

  /** Untuk issue yang dihapus. Laporan sprint yang sudah ditutup tidak berubah. */
  async removeFromOpenSprint(issueId: string, executor: DatabaseExecutor): Promise<void> {
    await executor
      .delete(sprintIssues)
      .where(and(eq(sprintIssues.issueId, issueId), isNull(sprintIssues.releasedAt)));
  }

  /** Isi sprint dengan status issue saat ini. */
  async listCurrent(
    sprintId: string,
    executor: DatabaseExecutor = this.db,
  ): Promise<SprintIssueRow[]> {
    return executor
      .select({
        id: issues.id,
        version: issues.version,
        code,
        title: issues.title,
        scope: sprintIssues.scope,
        status: issues.status,
      })
      .from(sprintIssues)
      .innerJoin(issues, eq(issues.id, sprintIssues.issueId))
      .innerJoin(projects, eq(projects.id, issues.projectId))
      .where(eq(sprintIssues.sprintId, sprintId))
      .orderBy(asc(issues.position), asc(issues.id));
  }

  /** Isi sprint tertutup. Sengaja tidak membaca tabel issues. */
  async listFinal(sprintId: string): Promise<ReportRow[]> {
    const rows = await this.db
      .select({
        code: sprintIssues.issueCodeSnapshot,
        title: sprintIssues.issueTitleSnapshot,
        scope: sprintIssues.scope,
        status: sprintIssues.finalStatus,
        isAwaitingQa: sprintIssues.finalAwaitingQa,
      })
      .from(sprintIssues)
      .where(eq(sprintIssues.sprintId, sprintId));

    return rows.map(({ code: savedCode, title, scope, status, isAwaitingQa }) => {
      if (savedCode === null || title === null || status === null) {
        throw new Error('Sprint tertutup tidak memiliki hasil akhir');
      }
      return { code: savedCode, title, scope, status, isAwaitingQa };
    });
  }

  async saveFinalResults(
    sprintId: string,
    awaitingQaIds: string[],
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .update(sprintIssues)
      .set({
        finalStatus: sql`${issues.status}`,
        finalAwaitingQa: inArray(issues.id, awaitingQaIds),
        issueCodeSnapshot: code,
        issueTitleSnapshot: sql`${issues.title}`,
      })
      .from(issues)
      .innerJoin(projects, eq(projects.id, issues.projectId))
      .where(and(eq(sprintIssues.sprintId, sprintId), eq(issues.id, sprintIssues.issueId)));
  }

  /** Setelah dilepas, issue boleh masuk sprint lain. */
  async release(sprintId: string, executor: DatabaseExecutor): Promise<void> {
    await executor
      .update(sprintIssues)
      .set({ releasedAt: new Date() })
      .where(eq(sprintIssues.sprintId, sprintId));
  }
}
