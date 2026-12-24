import type { GithubSignal, PullRequestActivity } from '@orbit/contracts';

type SignalSource = Pick<PullRequestActivity, 'state' | 'reviewState'> & {
  checks: Pick<PullRequestActivity['checks'], 'state'>;
};

export function isActivePullRequest({ state }: Pick<PullRequestActivity, 'state'>): boolean {
  return state === 'draft' || state === 'open';
}

/** Hal yang perlu perhatian. Setiap jenis paling banyak satu, walau PR-nya beberapa. */
export function getSignals(pullRequests: SignalSource[], isAwaitingQa: boolean): GithubSignal[] {
  const active = pullRequests.filter(isActivePullRequest);
  const conditions: Record<GithubSignal, boolean> = {
    awaiting_review: active.some((item) => item.state === 'open' && item.reviewState === null),
    changes_requested: active.some((item) => item.reviewState === 'changes_requested'),
    checks_failed: active.some((item) => item.checks.state === 'failed'),
    awaiting_qa: isAwaitingQa,
  };
  return (Object.keys(conditions) as GithubSignal[]).filter((signal) => conditions[signal]);
}
