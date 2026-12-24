import type { IssueStatus, PullRequestState } from '@orbit/contracts';

export interface QaInput {
  status: IssueStatus;
  /** Semua PR yang tertaut ke issue di repositori yang sedang terhubung. */
  pullRequests: LinkedPullRequest[];
  /** Versi yang sudah punya keputusan QA, lulus maupun gagal. */
  testedShas: string[];
}

export interface LinkedPullRequest {
  connectionId: string;
  number: number;
  state: PullRequestState;
  headSha: string;
  mergeCommitSha: string | null;
  mergedAt: Date | null;
}

/** Perbaikan yang sudah digabung dan menunggu keputusan penguji. */
export interface PendingQa {
  connectionId: string;
  pullRequestNumber: number;
  /** Versi yang harus diuji. */
  testedSha: string;
}

/**
 * Menunggu QA selalu dihitung dari PR dan hasil QA. Jika disimpan sebagai
 * status, keduanya bisa saling bertentangan.
 */
export function getQaState({ status, pullRequests, testedShas }: QaInput): PendingQa | null {
  const isStillActive = pullRequests.some(({ state }) => state === 'draft' || state === 'open');
  if (status !== 'review' || isStillActive) {
    return null;
  }
  const latest = pullRequests
    .filter(({ state }) => state === 'merged')
    .toSorted((a, b) => Number(b.mergedAt) - Number(a.mergedAt))[0];
  if (!latest) {
    return null;
  }
  // GitHub tidak menjamin commit hasil merge selalu disertakan.
  const testedSha = latest.mergeCommitSha ?? latest.headSha;
  return testedShas.includes(testedSha)
    ? null
    : { connectionId: latest.connectionId, pullRequestNumber: latest.number, testedSha };
}
