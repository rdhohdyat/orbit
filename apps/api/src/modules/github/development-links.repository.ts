import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray, isNull, lte, ne, sql } from 'drizzle-orm';
import type { GithubActivity, PullRequestActivity } from '@orbit/contracts';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { githubPullRequests, issueDevelopmentLinks, issues } from '../../database/schema/index.js';

export type NewDevelopmentLink = typeof issueDevelopmentLinks.$inferInsert;
type NewPullRequest = typeof githubPullRequests.$inferInsert;

@Injectable()
export class DevelopmentLinksRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /** Dari yang terbaru. */
  listActivity(
    { issueId, connectionId }: { issueId: string; connectionId: string },
    type: 'branch' | 'commit',
    limit: number,
  ): Promise<GithubActivity[]> {
    return this.db
      .select({
        key: issueDevelopmentLinks.externalKey,
        title: issueDevelopmentLinks.title,
        url: issueDevelopmentLinks.url,
      })
      .from(issueDevelopmentLinks)
      .where(
        and(
          eq(issueDevelopmentLinks.issueId, issueId),
          eq(issueDevelopmentLinks.connectionId, connectionId),
          eq(issueDevelopmentLinks.type, type),
        ),
      )
      .orderBy(desc(issueDevelopmentLinks.occurredAt), issueDevelopmentLinks.externalKey)
      .limit(limit);
  }

  listPullRequests(
    { issueId, connectionId }: { issueId: string; connectionId: string },
    executor: DatabaseExecutor = this.db,
  ): Promise<PullRequestActivity[]> {
    return executor
      .select({
        key: issueDevelopmentLinks.externalKey,
        title: githubPullRequests.title,
        url: githubPullRequests.url,
        state: githubPullRequests.state,
        reviewState: githubPullRequests.reviewState,
        reviewers: githubPullRequests.reviewers,
      })
      .from(issueDevelopmentLinks)
      .innerJoin(
        githubPullRequests,
        and(
          eq(githubPullRequests.connectionId, issueDevelopmentLinks.connectionId),
          eq(sql`${githubPullRequests.number}::text`, issueDevelopmentLinks.externalKey),
        ),
      )
      .where(
        and(
          eq(issueDevelopmentLinks.issueId, issueId),
          eq(issueDevelopmentLinks.connectionId, connectionId),
          eq(issueDevelopmentLinks.type, 'pull_request'),
        ),
      )
      .orderBy(desc(githubPullRequests.number));
  }

  /** Issue yang tertaut ke satu branch atau PR. Keduanya paling banyak punya satu. */
  async findIssueId(
    connectionId: string,
    type: 'branch' | 'pull_request',
    key: string,
    executor: DatabaseExecutor,
  ): Promise<string | undefined> {
    const [link] = await executor
      .select({ issueId: issueDevelopmentLinks.issueId })
      .from(issueDevelopmentLinks)
      .where(
        and(
          eq(issueDevelopmentLinks.connectionId, connectionId),
          eq(issueDevelopmentLinks.type, type),
          eq(issueDevelopmentLinks.externalKey, key),
        ),
      );
    return link?.issueId;
  }

  /** Pasangan nomor dan ID issue. Nomor yang tidak ada dilewati. */
  async findIssueIds(
    projectId: string,
    numbers: number[],
    executor: DatabaseExecutor,
  ): Promise<Map<number, string>> {
    if (numbers.length === 0) {
      return new Map();
    }
    const rows = await executor
      .select({ id: issues.id, number: issues.number })
      .from(issues)
      .where(
        and(
          eq(issues.projectId, projectId),
          inArray(issues.number, numbers),
          isNull(issues.deletedAt),
        ),
      );
    return new Map(rows.map((row) => [row.number, row.id]));
  }

  async upsertLinks(links: NewDevelopmentLink[], executor: DatabaseExecutor): Promise<void> {
    if (links.length === 0) {
      return;
    }
    await executor
      .insert(issueDevelopmentLinks)
      .values(links)
      .onConflictDoUpdate({
        target: [
          issueDevelopmentLinks.issueId,
          issueDevelopmentLinks.connectionId,
          issueDevelopmentLinks.type,
          issueDevelopmentLinks.externalKey,
        ],
        set: {
          title: sql`excluded.title`,
          url: sql`excluded.url`,
          occurredAt: sql`excluded.occurred_at`,
        },
      });
  }

  /** Judul PR bisa diubah, jadi tautannya bisa berpindah ke issue lain. */
  async deletePullRequestLinks(
    { connectionId, number }: { connectionId: string; number: number },
    keepIssueId: string | undefined,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .delete(issueDevelopmentLinks)
      .where(
        and(
          eq(issueDevelopmentLinks.connectionId, connectionId),
          eq(issueDevelopmentLinks.type, 'pull_request'),
          eq(issueDevelopmentLinks.externalKey, String(number)),
          keepIssueId ? ne(issueDevelopmentLinks.issueId, keepIssueId) : undefined,
        ),
      );
  }

  /** Mengembalikan false jika data yang tersimpan ternyata lebih baru. */
  async upsertPullRequest(data: NewPullRequest, executor: DatabaseExecutor): Promise<boolean> {
    const saved = await executor
      .insert(githubPullRequests)
      .values(data)
      .onConflictDoUpdate({
        target: [githubPullRequests.connectionId, githubPullRequests.number],
        set: data,
        setWhere: lte(githubPullRequests.githubUpdatedAt, data.githubUpdatedAt),
      })
      .returning({ number: githubPullRequests.number });
    return saved.length > 0;
  }
}
