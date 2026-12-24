import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import {
  githubPullRequests,
  issueDevelopmentLinks,
  issues,
  qaResults,
  repositoryConnections,
} from '../../database/schema/index.js';
import { getQaState } from './qa-state.js';
import type { PendingQa, QaInput } from './qa-state.js';

@Injectable()
export class QaRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /**
   * Issue yang menunggu QA di satu proyek, atau hanya `issueId` jika diisi.
   * Setelah koneksi diputus tidak ada lagi yang menunggu, sehingga kartu bisa
   * dipindahkan manual seperti biasa.
   */
  async listPending(
    { projectId, issueId }: { projectId: string; issueId?: string },
    executor: DatabaseExecutor = this.db,
  ): Promise<Map<string, PendingQa>> {
    const rows = await executor
      .select({
        issueId: issues.id,
        status: issues.status,
        pullRequest: {
          connectionId: githubPullRequests.connectionId,
          number: githubPullRequests.number,
          state: githubPullRequests.state,
          headSha: githubPullRequests.headSha,
          mergeCommitSha: githubPullRequests.mergeCommitSha,
          mergedAt: githubPullRequests.mergedAt,
        },
        testedShas: sql<string[]>`array(
          select ${qaResults.testedSha} from ${qaResults} where ${qaResults.issueId} = ${issues.id}
        )`,
      })
      .from(issues)
      .innerJoin(
        repositoryConnections,
        and(
          eq(repositoryConnections.projectId, issues.projectId),
          eq(repositoryConnections.status, 'active'),
        ),
      )
      .innerJoin(
        issueDevelopmentLinks,
        and(
          eq(issueDevelopmentLinks.issueId, issues.id),
          eq(issueDevelopmentLinks.connectionId, repositoryConnections.id),
          eq(issueDevelopmentLinks.type, 'pull_request'),
        ),
      )
      .innerJoin(
        githubPullRequests,
        and(
          eq(githubPullRequests.connectionId, issueDevelopmentLinks.connectionId),
          eq(sql`${githubPullRequests.number}::text`, issueDevelopmentLinks.externalKey),
        ),
      )
      .where(
        and(
          eq(issues.projectId, projectId),
          eq(issues.status, 'review'),
          isNull(issues.deletedAt),
          issueId ? eq(issues.id, issueId) : undefined,
        ),
      );

    const inputs = new Map<string, QaInput>();
    for (const { issueId: id, status, pullRequest, testedShas } of rows) {
      const input = inputs.get(id) ?? { status, pullRequests: [], testedShas };
      input.pullRequests.push(pullRequest);
      inputs.set(id, input);
    }
    return new Map(
      [...inputs].flatMap(([id, input]) => {
        const pending = getQaState(input);
        return pending ? [[id, pending] as const] : [];
      }),
    );
  }

  async create(data: typeof qaResults.$inferInsert, executor: DatabaseExecutor): Promise<void> {
    await executor.insert(qaResults).values(data);
  }
}
