import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray, isNull, lte, ne, sql } from 'drizzle-orm';
import type { GithubActivity, PullRequestActivity } from '@orbit/contracts';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import {
  githubPullRequests,
  issueDevelopmentLinks,
  issues,
  pullRequestChecks,
} from '../../database/schema/index.js';
import { getCheckState, summarizeChecks } from './checks-summary.js';

export type NewDevelopmentLink = typeof issueDevelopmentLinks.$inferInsert;
type NewPullRequest = typeof githubPullRequests.$inferInsert;
type NewCheck = typeof pullRequestChecks.$inferInsert;
type LinkedPullRequest = PullRequestActivity & { issueId: string };

interface CheckRow {
  key: string;
  name: string;
  url: string | null;
  status: string;
  conclusion: string | null;
}

/** Hasil untuk commit lama tidak ikut, supaya tidak menutupi keadaan sekarang. */
const latestChecks = sql<CheckRow[]>`(
  select coalesce(
    json_agg(
      json_build_object(
        'key', ${pullRequestChecks.checkRunId}::text,
        'name', ${pullRequestChecks.name},
        'url', ${pullRequestChecks.url},
        'status', ${pullRequestChecks.status},
        'conclusion', ${pullRequestChecks.conclusion}
      )
      order by ${pullRequestChecks.name}, ${pullRequestChecks.checkRunId}
    ),
    '[]'
  )
  from ${pullRequestChecks}
  where ${pullRequestChecks.connectionId} = ${githubPullRequests.connectionId}
    and ${pullRequestChecks.pullRequestNumber} = ${githubPullRequests.number}
    and ${pullRequestChecks.headSha} = ${githubPullRequests.headSha}
)`;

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

  /** PR yang tertaut, dari yang terbaru. Tanpa `issueId`, untuk semua issue. */
  async listPullRequests(
    { issueId, connectionId }: { issueId?: string; connectionId: string },
    executor: DatabaseExecutor = this.db,
  ): Promise<LinkedPullRequest[]> {
    const rows = await executor
      .select({
        issueId: issueDevelopmentLinks.issueId,
        key: issueDevelopmentLinks.externalKey,
        title: githubPullRequests.title,
        url: githubPullRequests.url,
        state: githubPullRequests.state,
        reviewState: githubPullRequests.reviewState,
        reviewers: githubPullRequests.reviewers,
        checks: latestChecks,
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
          eq(issueDevelopmentLinks.connectionId, connectionId),
          eq(issueDevelopmentLinks.type, 'pull_request'),
          issueId ? eq(issueDevelopmentLinks.issueId, issueId) : undefined,
        ),
      )
      .orderBy(desc(githubPullRequests.number));

    return rows.map(({ checks, ...row }) => {
      const items = checks.map(({ status, conclusion, ...check }) => ({
        ...check,
        state: getCheckState(status, conclusion),
      }));
      return { ...row, checks: { state: summarizeChecks(items.map((item) => item.state)), items } };
    });
  }

  /** Nomor PR yang masih berjalan dan commit terbarunya `headSha`. */
  async listActiveNumbers(connectionId: string, headSha: string): Promise<number[]> {
    const rows = await this.db
      .select({ number: githubPullRequests.number })
      .from(githubPullRequests)
      .where(
        and(
          eq(githubPullRequests.connectionId, connectionId),
          eq(githubPullRequests.headSha, headSha),
          inArray(githubPullRequests.state, ['draft', 'open']),
        ),
      );
    return rows.map((row) => row.number);
  }

  async replaceChecks(
    pullRequest: Pick<NewCheck, 'connectionId' | 'pullRequestNumber'>,
    checks: Omit<NewCheck, 'connectionId' | 'pullRequestNumber'>[],
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .delete(pullRequestChecks)
      .where(
        and(
          eq(pullRequestChecks.connectionId, pullRequest.connectionId),
          eq(pullRequestChecks.pullRequestNumber, pullRequest.pullRequestNumber),
        ),
      );
    if (checks.length > 0) {
      await executor
        .insert(pullRequestChecks)
        .values(checks.map((check) => ({ ...pullRequest, ...check })));
    }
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
