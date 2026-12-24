import { canMoveIssue } from '@orbit/contracts';
import type { IssueStatus, PullRequestActivity } from '@orbit/contracts';
import { isActivePullRequest } from './issue-signals.js';
import type { WebhookPayload } from './webhook-payload.js';

/** Kejadian di GitHub yang bisa memindahkan kartu. */
export type AutomationTrigger =
  | { type: 'push'; branch: string }
  | { type: 'review_ready'; pullRequest: string; reason: string }
  | { type: 'changes_requested'; pullRequest: string };

export interface AutomationContext {
  isEnabled: boolean;
  isProjectArchived: boolean;
  /** false juga untuk bot dan akun GitHub yang tidak tertaut ke Orbit. */
  isActorAllowed: boolean;
  defaultBranch: string;
  status: IssueStatus;
  /** Semua PR yang tertaut ke issue, termasuk yang sudah selesai. */
  pullRequests: Pick<PullRequestActivity, 'key' | 'state' | 'reviewState'>[];
  occurredAt: Date;
  /** Perpindahan terakhir yang bukan dari GitHub. */
  lastManualMoveAt: Date | null;
}

export type AutomationDecision =
  { move: true; toStatus: IssueStatus; reason: string } | { move: false; why: string };

const READY_ACTIONS: Record<string, string> = {
  opened: 'dibuka',
  reopened: 'dibuka kembali',
  ready_for_review: 'keluar dari Draft',
  review_requested: 'diminta untuk ditinjau',
};

/** Mengembalikan null untuk kejadian yang tidak pernah memindahkan kartu. */
export function readTrigger(payload: WebhookPayload): AutomationTrigger | null {
  switch (payload.type) {
    case 'push':
      return { type: 'push', branch: payload.branch };
    case 'pull_request': {
      const action = READY_ACTIONS[payload.action ?? ''];
      const pullRequest = String(payload.number);
      return action
        ? { type: 'review_ready', pullRequest, reason: `PR #${pullRequest} ${action}` }
        : null;
    }
    case 'pull_request_review':
      return payload.requestsChanges
        ? { type: 'changes_requested', pullRequest: String(payload.number) }
        : null;
    // Checks hanya mengubah indikator.
    case 'check_run':
    case 'installation':
      return null;
  }
}

/** Seluruh aturan otomatisasi. Fungsi ini tidak membaca atau mengubah database. */
export function decideMove(
  trigger: AutomationTrigger,
  context: AutomationContext,
): AutomationDecision {
  const why = findBlocker(context);
  if (why) {
    return stay(why);
  }
  switch (trigger.type) {
    case 'push':
      // Merge commit di branch utama sering memuat kode issue.
      return trigger.branch === context.defaultBranch
        ? stay('push ke branch utama')
        : moveFrom('todo', 'in_progress', `Push ke branch ${trigger.branch}`, context);

    case 'review_ready': {
      const pullRequest = findActive(context, trigger.pullRequest);
      // Webhook bisa terlambat, jadi yang dipercaya adalah kondisi PR saat ini.
      return pullRequest?.state === 'open' && pullRequest.reviewState !== 'changes_requested'
        ? moveFrom('in_progress', 'review', trigger.reason, context)
        : stay('PR belum siap ditinjau');
    }
    case 'changes_requested': {
      const pullRequest = findActive(context, trigger.pullRequest);
      return pullRequest?.reviewState === 'changes_requested'
        ? moveFrom('review', 'in_progress', `Revisi diminta di PR #${pullRequest.key}`, context)
        : stay('permintaan revisi sudah tidak berlaku');
    }
  }
}

/**
 * Pesan tentang PR bisa datang sebelum pesan push-nya. Saat itu kartu masih
 * Todo dan tidak bisa langsung ke Review, jadi kesempatannya diperiksa lagi
 * setelah push memindahkan kartu ke In Progress.
 */
export function decideAfterPush(context: AutomationContext): AutomationDecision {
  const [pullRequest] = context.pullRequests.filter(isActivePullRequest);
  if (!pullRequest) {
    return stay('belum ada PR aktif');
  }
  const reason = `PR #${pullRequest.key} siap ditinjau`;
  return decideMove(
    { type: 'review_ready', pullRequest: pullRequest.key, reason },
    { ...context, status: 'in_progress' },
  );
}

function findBlocker(context: AutomationContext): string | undefined {
  if (!context.isEnabled) {
    return 'otomatisasi mati';
  }
  if (context.isProjectArchived) {
    return 'proyek diarsipkan';
  }
  if (!context.isActorAllowed) {
    return 'pelaku bukan anggota yang boleh mengubah issue';
  }
  if (context.pullRequests.filter(isActivePullRequest).length > 1) {
    return 'ada lebih dari satu PR aktif';
  }
  if (context.lastManualMoveAt && context.lastManualMoveAt > context.occurredAt) {
    return 'kartu sudah dipindah manual setelah kejadian ini';
  }
  return undefined;
}

function moveFrom(
  from: IssueStatus,
  toStatus: IssueStatus,
  reason: string,
  { status }: AutomationContext,
): AutomationDecision {
  return status === from && canMoveIssue(from, toStatus)
    ? { move: true, toStatus, reason }
    : stay(`status kartu ${status}`);
}

function findActive({ pullRequests }: AutomationContext, key: string) {
  return pullRequests.find((item) => item.key === key && isActivePullRequest(item));
}

function stay(why: string): AutomationDecision {
  return { move: false, why };
}
