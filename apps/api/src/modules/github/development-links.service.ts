import { Injectable } from '@nestjs/common';
import type { GithubReviewItem, ReviewState } from '@orbit/contracts';
import type { DatabaseExecutor } from '../../database/database.module.js';
import { DevelopmentLinksRepository } from './development-links.repository.js';
import type { NewDevelopmentLink } from './development-links.repository.js';
import type { GithubPullRequest } from './github-app.client.js';
import { findIssueNumbers } from './issue-code-matcher.js';
import type { LockedConnection } from './repository-connections.repository.js';
import { WebhookEventsRepository } from './webhook-events.repository.js';
import type { WebhookPayload } from './webhook-payload.js';

type PushPayload = Extract<WebhookPayload, { type: 'push' }>;
type LinkTarget = Omit<NewDevelopmentLink, 'issueId' | 'connectionId'>;

/**
 * Menautkan branch, commit, dan PR ke issue lewat kodenya. Aktivitas yang
 * menyebut lebih dari satu issue tidak ditautkan, melainkan dikembalikan untuk
 * diperiksa manusia.
 */
@Injectable()
export class DevelopmentLinksService {
  constructor(
    private readonly linksRepository: DevelopmentLinksRepository,
    private readonly eventsRepository: WebhookEventsRepository,
  ) {}

  async linkPush(
    connection: LockedConnection,
    { branch, commits }: PushPayload,
    receivedAt: Date,
    executor: DatabaseExecutor,
  ): Promise<GithubReviewItem[]> {
    const branchNumbers = findIssueNumbers(branch, connection.projectKey);
    const branchTarget: LinkTarget = {
      type: 'branch',
      externalKey: branch,
      title: branch,
      url: getBranchUrl(connection.fullName, branch),
      occurredAt: receivedAt,
    };

    const matches = [
      { target: branchTarget, numbers: branchNumbers },
      ...commits.map((commit) => {
        const target: LinkTarget = {
          type: 'commit',
          externalKey: commit.sha,
          title: commit.title,
          url: commit.url,
          occurredAt: new Date(commit.committedAt),
        };
        const numbers = findIssueNumbers(commit.title, connection.projectKey);
        // Tanpa kode sendiri, commit mengikuti branch-nya. Commit lama yang
        // terbawa, misalnya saat main digabung ke branch ini, tidak diikutkan.
        const isFollowing = numbers.length === 0 && commit.isNew && branchNumbers.length === 1;
        return { target, numbers: isFollowing ? branchNumbers : numbers };
      }),
    ];

    const single = matches.flatMap(({ target, numbers: [number, ...others] }) =>
      number !== undefined && others.length === 0 ? [{ target, number }] : [],
    );
    const issueIds = await this.linksRepository.findIssueIds(
      connection.projectId,
      [...new Set(single.map(({ number }) => number))],
      executor,
    );
    const links = single.flatMap(({ target, number }) => {
      const issueId = issueIds.get(number);
      return issueId ? [{ ...target, issueId, connectionId: connection.id }] : [];
    });
    await this.linksRepository.upsertLinks(links, executor);

    return matches
      .filter(({ numbers }) => numbers.length > 1)
      .map(({ target }) => toReview(target));
  }

  async linkPullRequest(
    connection: LockedConnection,
    pullRequest: GithubPullRequest,
    executor: DatabaseExecutor,
  ): Promise<GithubReviewItem[]> {
    const { number, title } = pullRequest;
    const isSaved = await this.linksRepository.upsertPullRequest(
      {
        connectionId: connection.id,
        number,
        title,
        url: pullRequest.html_url,
        state: getState(pullRequest),
        headBranch: pullRequest.head.ref,
        headSha: pullRequest.head.sha,
        mergeCommitSha: pullRequest.merge_commit_sha ?? undefined,
        reviewState: getReviewState(pullRequest),
        reviewers: pullRequest.requested_reviewers.map((reviewer) => reviewer.login),
        mergedAt: pullRequest.merged_at,
        githubUpdatedAt: pullRequest.updated_at,
      },
      executor,
    );
    if (!isSaved) {
      return [];
    }
    if (pullRequest.checks) {
      await this.linksRepository.replaceChecks(
        { connectionId: connection.id, pullRequestNumber: number },
        pullRequest.checks.map((check) => ({
          checkRunId: check.id,
          headSha: pullRequest.head.sha,
          name: check.name,
          status: check.status,
          conclusion: check.conclusion,
          url: check.html_url,
        })),
        executor,
      );
    }
    await this.eventsRepository.resolveReview(connection.id, pullRequest.html_url, executor);

    // Judul dan branch yang menunjuk issue berbeda dianggap ambigu.
    const numbers = findIssueNumbers(`${title} ${pullRequest.head.ref}`, connection.projectKey);
    const target: LinkTarget = {
      type: 'pull_request',
      externalKey: String(number),
      title,
      url: pullRequest.html_url,
      occurredAt: pullRequest.updated_at,
    };
    const issueIds = await this.linksRepository.findIssueIds(
      connection.projectId,
      numbers,
      executor,
    );
    const issueId = numbers.length === 1 ? [...issueIds.values()][0] : undefined;
    await this.linksRepository.deletePullRequestLinks(
      { connectionId: connection.id, number },
      issueId,
      executor,
    );
    if (issueId) {
      await this.linksRepository.upsertLinks(
        [{ ...target, issueId, connectionId: connection.id }],
        executor,
      );
    }
    return numbers.length > 1 ? [toReview(target)] : [];
  }
}

function toReview({ type, title, url }: LinkTarget): GithubReviewItem {
  return { type, title, url };
}

function getState(pullRequest: GithubPullRequest): 'draft' | 'open' | 'closed' | 'merged' {
  if (pullRequest.merged_at) {
    return 'merged';
  }
  return pullRequest.state === 'open' && pullRequest.draft ? 'draft' : pullRequest.state;
}

/**
 * Yang berlaku adalah keputusan terakhir setiap peninjau. Komentar tidak
 * mengubahnya, sedangkan permintaan meninjau ulang membatalkannya.
 */
function getReviewState({
  reviews,
  requested_reviewers,
}: Pick<GithubPullRequest, 'reviews' | 'requested_reviewers'>): ReviewState | null {
  const decisions = new Map<string, string>();
  for (const { user, state } of reviews) {
    if (user && ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(state)) {
      decisions.set(user.login, state);
    }
  }
  for (const { login } of requested_reviewers) {
    decisions.delete(login);
  }
  const states = [...decisions.values()];
  if (states.includes('CHANGES_REQUESTED')) {
    return 'changes_requested';
  }
  return states.includes('APPROVED') ? 'approved' : null;
}

function getBranchUrl(fullName: string, branch: string): string {
  const path = branch.split('/').map(encodeURIComponent).join('/');
  return `https://github.com/${fullName}/tree/${path}`;
}
