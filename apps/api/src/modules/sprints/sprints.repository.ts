import { Inject, Injectable } from '@nestjs/common';
import type { Sprint, SprintInput } from '@orbit/contracts';
import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { issues, sprintIssues, sprints } from '../../database/schema/index.js';

/** Sprint tertutup memakai status yang disimpan, bukan status issue saat ini. */
const isDone = sql`
  case when ${sprints.status} = 'closed'
    then ${sprintIssues.finalStatus} = 'done'
    else ${issues.status} = 'done'
  end`;

const sprintColumns = {
  id: sprints.id,
  name: sprints.name,
  goal: sprints.goal,
  startDate: sprints.startDate,
  endDate: sprints.endDate,
  status: sprints.status,
  issueCount: count(sprintIssues.issueId),
  doneCount: sql<number>`count(*) filter (where ${isDone})`.mapWith(Number),
};

@Injectable()
export class SprintsRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async create(projectId: string, input: SprintInput, executor: DatabaseExecutor): Promise<string> {
    const [sprint] = await executor
      .insert(sprints)
      .values({ ...input, projectId })
      .returning({ id: sprints.id });
    if (!sprint) {
      throw new Error('Database tidak mengembalikan sprint baru');
    }
    return sprint.id;
  }

  async update(
    projectId: string,
    sprintId: string,
    changes: Partial<typeof sprints.$inferInsert>,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .update(sprints)
      .set(changes)
      .where(and(eq(sprints.id, sprintId), eq(sprints.projectId, projectId)));
  }

  /** Yang terbaru di atas. */
  async list(projectId: string): Promise<Sprint[]> {
    return this.selectWithCounts(this.db)
      .where(eq(sprints.projectId, projectId))
      .groupBy(sprints.id)
      .orderBy(desc(sprints.startDate), desc(sprints.createdAt), asc(sprints.id));
  }

  async findById(
    projectId: string,
    sprintId: string,
    executor: DatabaseExecutor = this.db,
  ): Promise<Sprint | undefined> {
    const [sprint] = await this.selectWithCounts(executor)
      .where(and(eq(sprints.id, sprintId), eq(sprints.projectId, projectId)))
      .groupBy(sprints.id);
    return sprint;
  }

  private selectWithCounts(executor: DatabaseExecutor) {
    return executor
      .select(sprintColumns)
      .from(sprints)
      .leftJoin(sprintIssues, eq(sprintIssues.sprintId, sprints.id))
      .leftJoin(issues, eq(issues.id, sprintIssues.issueId));
  }
}
