import type { IssueStatus } from './issue.js';

interface TransitionRule {
  to: IssueStatus;
  needsReason: boolean;
}

/** Semua perpindahan status yang boleh. Selain ini, API menolaknya. */
const TRANSITIONS: Record<IssueStatus, TransitionRule[]> = {
  backlog: [{ to: 'todo', needsReason: false }],
  todo: [{ to: 'in_progress', needsReason: false }],
  in_progress: [{ to: 'review', needsReason: false }],
  review: [
    { to: 'done', needsReason: false },
    { to: 'in_progress', needsReason: true },
  ],
  done: [{ to: 'in_progress', needsReason: true }],
};

export function getNextStatuses(from: IssueStatus): IssueStatus[] {
  return TRANSITIONS[from].map((rule) => rule.to);
}

/** Mengurutkan kartu di kolom yang sama bukan perpindahan status, jadi selalu boleh. */
export function canMoveIssue(from: IssueStatus, to: IssueStatus): boolean {
  return from === to || getNextStatuses(from).includes(to);
}

export function moveNeedsReason(from: IssueStatus, to: IssueStatus): boolean {
  return TRANSITIONS[from].some((rule) => rule.to === to && rule.needsReason);
}
