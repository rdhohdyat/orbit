import { Inject, Injectable } from '@nestjs/common';
import type {
  Issue,
  IssueSearchResult,
  IssueStatus,
  IssueSummary,
  IssueTransition,
  ListIssuesQuery,
  MyIssue,
  MyIssuesView,
  Person,
} from '@orbit/contracts';
import { and, asc, desc, eq, exists, ilike, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { containsPattern } from '../../common/like-pattern.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import {
  issueLabels,
  issueTransitions,
  issues,
  labels,
  projectMembers,
  projects,
  sprintIssues,
  sprints,
  users,
  webhookEvents,
  workspaceMembers,
  workspaces,
} from '../../database/schema/index.js';
import type { WorkspaceAccess } from '../access/access.service.js';
import { isVisibleProject } from '../access/visible-projects.js';
import type { PositionedCard } from './board-position.js';
import { isOverdue, today } from './issue-due-date.js';

type NewIssue = typeof issues.$inferInsert;
type IssueChanges = Partial<Omit<NewIssue, 'id' | 'projectId' | 'number' | 'version'>>;

/** `connectionId` adalah repositori asal alasannya, jika perpindahannya dari GitHub. */
export type StoredTransition = IssueTransition & { connectionId: string | null };

const SEARCH_LIMIT = 10;

const assignees = alias(users, 'assignees');
const creators = alias(users, 'creators');

const code = sql<string>`${projects.key} || '-' || ${issues.number}`;

// Baris yang dilepas tidak ikut digabung, jadi `closed` tidak pernah muncul.
const openSprintStatus = sql<'planned' | 'active'>`${sprints.status}`;
const isOpenSprintIssue = and(eq(sprintIssues.issueId, issues.id), isNull(sprintIssues.releasedAt));

const summaryColumns = {
  id: issues.id,
  number: issues.number,
  code,
  type: issues.type,
  title: issues.title,
  status: issues.status,
  priority: issues.priority,
  assignee: { id: assignees.id, name: assignees.name },
  dueDate: issues.dueDate,
  labels: sql<string[]>`array(
    select ${labels.name} from ${issueLabels}
    join ${labels} on ${labels.id} = ${issueLabels.labelId}
    where ${issueLabels.issueId} = ${issues.id}
    order by lower(${labels.name})
  )`,
  sprint: { id: sprints.id, name: sprints.name, status: openSprintStatus },
  version: issues.version,
};

const searchColumns = {
  id: issues.id,
  code,
  title: issues.title,
  type: issues.type,
  status: issues.status,
  projectId: projects.id,
  projectName: projects.name,
};

const detailColumns = {
  ...summaryColumns,
  description: issues.description,
  reproSteps: issues.reproSteps,
  actualResult: issues.actualResult,
  expectedResult: issues.expectedResult,
  acceptanceCriteria: issues.acceptanceCriteria,
  creator: { id: creators.id, name: creators.name },
};

/**
 * Setiap kueri menyaring `projectId`. AccessService sudah memastikan proyek itu
 * berada di workspace yang diminta sebelum repository ini dipanggil.
 */
@Injectable()
export class IssuesRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async create(data: NewIssue, executor: DatabaseExecutor): Promise<string> {
    const [issue] = await executor.insert(issues).values(data).returning({ id: issues.id });
    if (!issue) {
      throw new Error('Database tidak mengembalikan issue baru');
    }
    return issue.id;
  }

  async list(projectId: string, query: ListIssuesQuery): Promise<IssueSummary[]> {
    return this.db
      .select(summaryColumns)
      .from(issues)
      .innerJoin(projects, eq(projects.id, issues.projectId))
      .innerJoin(workspaces, eq(workspaces.id, projects.workspaceId))
      .leftJoin(assignees, eq(assignees.id, issues.assigneeId))
      .leftJoin(sprintIssues, isOpenSprintIssue)
      .leftJoin(sprints, eq(sprints.id, sprintIssues.sprintId))
      .where(
        and(
          eq(issues.projectId, projectId),
          isNull(issues.deletedAt),
          query.search ? matchesText(query.search) : undefined,
          query.type ? eq(issues.type, query.type) : undefined,
          query.status ? eq(issues.status, query.status) : undefined,
          query.priority ? eq(issues.priority, query.priority) : undefined,
          query.label ? this.hasLabel(query.label) : undefined,
          matchesAssignee(query.assignee),
          matchesDueDate(query.due),
          query.sprint ? eq(sprints.status, query.sprint) : undefined,
        ),
      )
      .orderBy(asc(issues.status), asc(issues.position), asc(issues.id));
  }

  async findById(
    projectId: string,
    issueId: string,
    executor: DatabaseExecutor = this.db,
  ): Promise<Issue | undefined> {
    const [issue] = await this.selectDetail(executor).where(
      and(eq(issues.projectId, projectId), eq(issues.id, issueId), isNull(issues.deletedAt)),
    );
    return issue;
  }

  async findByNumber(projectId: string, number: number): Promise<Issue | undefined> {
    const [issue] = await this.selectDetail(this.db).where(
      and(eq(issues.projectId, projectId), eq(issues.number, number), isNull(issues.deletedAt)),
    );
    return issue;
  }

  /** Mengembalikan false jika versinya sudah tertinggal. */
  async update(
    projectId: string,
    issueId: string,
    version: number,
    changes: IssueChanges,
    executor: DatabaseExecutor,
  ): Promise<boolean> {
    const updated = await executor
      .update(issues)
      .set({ ...changes, version: version + 1 })
      .where(
        and(
          eq(issues.projectId, projectId),
          eq(issues.id, issueId),
          eq(issues.version, version),
          isNull(issues.deletedAt),
        ),
      )
      .returning({ id: issues.id });
    return updated.length > 0;
  }

  async softDelete(projectId: string, issueId: string, executor: DatabaseExecutor): Promise<void> {
    await executor
      .update(issues)
      .set({ deletedAt: new Date() })
      .where(and(eq(issues.projectId, projectId), eq(issues.id, issueId)));
  }

  /** Kartu di satu kolom dari atas ke bawah, tanpa kartu yang sedang dipindah. */
  async listColumn(
    projectId: string,
    status: IssueStatus,
    exceptIssueId: string | null,
    executor: DatabaseExecutor,
  ): Promise<PositionedCard[]> {
    return executor
      .select({ id: issues.id, position: issues.position })
      .from(issues)
      .where(
        and(
          eq(issues.projectId, projectId),
          eq(issues.status, status),
          isNull(issues.deletedAt),
          exceptIssueId ? ne(issues.id, exceptIssueId) : undefined,
        ),
      )
      .orderBy(asc(issues.position), asc(issues.id));
  }

  /**
   * Dari ID yang diberikan, hanya issue Backlog milik proyek ini yang belum
   * dijadwalkan ke sprint mana pun.
   */
  async listPlannable(
    projectId: string,
    issueIds: string[],
    executor: DatabaseExecutor,
  ): Promise<{ id: string; status: IssueStatus; version: number }[]> {
    return executor
      .select({ id: issues.id, status: issues.status, version: issues.version })
      .from(issues)
      .leftJoin(sprintIssues, isOpenSprintIssue)
      .where(
        and(
          eq(issues.projectId, projectId),
          inArray(issues.id, issueIds),
          eq(issues.status, 'backlog'),
          isNull(issues.deletedAt),
          isNull(sprintIssues.issueId),
        ),
      )
      .orderBy(asc(issues.position), asc(issues.id));
  }

  /** Versi tidak naik, karena urutan kartu tidak berubah bagi pengguna. */
  async updatePositions(
    projectId: string,
    cards: PositionedCard[],
    executor: DatabaseExecutor,
  ): Promise<void> {
    for (const card of cards) {
      await executor
        .update(issues)
        .set({ position: card.position })
        .where(and(eq(issues.projectId, projectId), eq(issues.id, card.id)));
    }
  }

  /** Orang yang bisa membuka proyek, jadi boleh menjadi penanggung jawab. */
  async listAssignees(
    workspaceId: string,
    projectId: string,
    executor: DatabaseExecutor = this.db,
  ): Promise<Person[]> {
    return executor
      .select({ id: users.id, name: users.name })
      .from(workspaceMembers)
      .innerJoin(users, eq(users.id, workspaceMembers.userId))
      .leftJoin(
        projectMembers,
        and(
          eq(projectMembers.userId, workspaceMembers.userId),
          eq(projectMembers.projectId, projectId),
        ),
      )
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          or(ne(workspaceMembers.role, 'member'), eq(projectMembers.projectId, projectId)),
        ),
      )
      .orderBy(asc(users.name), asc(users.id));
  }

  async listLabels(projectId: string): Promise<string[]> {
    const rows = await this.db
      .select({ name: labels.name })
      .from(labels)
      .where(
        and(
          eq(labels.projectId, projectId),
          exists(
            this.db
              .select({ id: issues.id })
              .from(issueLabels)
              .innerJoin(issues, eq(issues.id, issueLabels.issueId))
              .where(and(eq(issueLabels.labelId, labels.id), isNull(issues.deletedAt))),
          ),
        ),
      )
      .orderBy(asc(sql`lower(${labels.name})`));
    return rows.map((row) => row.name);
  }

  /** Mengganti semua label issue. Label yang belum ada di proyek dibuat dulu. */
  async setLabels(
    projectId: string,
    issueId: string,
    names: string[],
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor.delete(issueLabels).where(eq(issueLabels.issueId, issueId));
    if (names.length === 0) {
      return;
    }

    await executor
      .insert(labels)
      .values(names.map((name) => ({ projectId, name })))
      .onConflictDoNothing();
    const rows = await executor
      .select({ id: labels.id })
      .from(labels)
      .where(
        and(
          eq(labels.projectId, projectId),
          or(...names.map((name) => sql`lower(${labels.name}) = lower(${name})`)),
        ),
      );
    await executor
      .insert(issueLabels)
      .values(rows.map((label) => ({ projectId, issueId, labelId: label.id })));
  }

  async addTransition(
    data: typeof issueTransitions.$inferInsert,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor.insert(issueTransitions).values(data);
  }

  async listTransitions(issueId: string): Promise<StoredTransition[]> {
    const rows = await this.db
      .select({
        id: issueTransitions.id,
        fromStatus: issueTransitions.fromStatus,
        toStatus: issueTransitions.toStatus,
        source: issueTransitions.source,
        reason: issueTransitions.reason,
        actor: { id: users.id, name: users.name },
        createdAt: issueTransitions.createdAt,
        connectionId: webhookEvents.connectionId,
      })
      .from(issueTransitions)
      .innerJoin(users, eq(users.id, issueTransitions.actorId))
      .leftJoin(webhookEvents, eq(webhookEvents.id, issueTransitions.webhookEventId))
      .where(eq(issueTransitions.issueId, issueId))
      .orderBy(desc(issueTransitions.createdAt), desc(issueTransitions.id));
    return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }

  /** Termasuk perpindahan karena sprint, karena itu juga keputusan orang. */
  async findLastManualMoveAt(issueId: string, executor: DatabaseExecutor): Promise<Date | null> {
    const [last] = await executor
      .select({ createdAt: issueTransitions.createdAt })
      .from(issueTransitions)
      .where(and(eq(issueTransitions.issueId, issueId), ne(issueTransitions.source, 'github')))
      .orderBy(desc(issueTransitions.createdAt))
      .limit(1);
    return last?.createdAt ?? null;
  }

  async search(access: WorkspaceAccess, text: string): Promise<IssueSearchResult[]> {
    return this.db
      .select(searchColumns)
      .from(issues)
      .innerJoin(projects, eq(projects.id, issues.projectId))
      .where(
        and(
          isVisibleProject(this.db, access),
          ne(projects.status, 'archived'),
          isNull(issues.deletedAt),
          matchesText(text),
        ),
      )
      .orderBy(desc(issues.updatedAt), asc(issues.id))
      .limit(SEARCH_LIMIT);
  }

  async listAssigned(access: WorkspaceAccess, view: MyIssuesView): Promise<MyIssue[]> {
    return (
      this.db
        .select({ ...searchColumns, priority: issues.priority, dueDate: issues.dueDate })
        .from(issues)
        .innerJoin(projects, eq(projects.id, issues.projectId))
        .where(
          and(
            isVisibleProject(this.db, access),
            ne(projects.status, 'archived'),
            isNull(issues.deletedAt),
            eq(issues.assigneeId, access.userId),
            view === 'done' ? eq(issues.status, 'done') : ne(issues.status, 'done'),
          ),
        )
        // Tenggat terdekat di atas. PostgreSQL menaruh yang tanpa tenggat di akhir.
        .orderBy(
          ...(view === 'done'
            ? [desc(issues.updatedAt)]
            : [asc(issues.dueDate), desc(issues.priority)]),
          asc(issues.id),
        )
    );
  }

  private selectDetail(executor: DatabaseExecutor) {
    return executor
      .select(detailColumns)
      .from(issues)
      .innerJoin(projects, eq(projects.id, issues.projectId))
      .innerJoin(creators, eq(creators.id, issues.creatorId))
      .leftJoin(assignees, eq(assignees.id, issues.assigneeId))
      .leftJoin(sprintIssues, isOpenSprintIssue)
      .leftJoin(sprints, eq(sprints.id, sprintIssues.sprintId));
  }

  private hasLabel(name: string) {
    return exists(
      this.db
        .select({ id: labels.id })
        .from(issueLabels)
        .innerJoin(labels, eq(labels.id, issueLabels.labelId))
        .where(
          and(eq(issueLabels.issueId, issues.id), sql`lower(${labels.name}) = lower(${name})`),
        ),
    );
  }
}

function matchesText(text: string) {
  const pattern = containsPattern(text);
  return or(ilike(issues.title, pattern), ilike(code, pattern));
}

function matchesAssignee(assignee: ListIssuesQuery['assignee']) {
  if (!assignee) {
    return undefined;
  }
  return assignee === 'none' ? isNull(issues.assigneeId) : eq(issues.assigneeId, assignee);
}

function matchesDueDate(due: ListIssuesQuery['due']) {
  if (!due) {
    return undefined;
  }
  return due === 'overdue'
    ? isOverdue
    : and(ne(issues.status, 'done'), sql`${issues.dueDate} between ${today} and ${today} + 7`);
}
