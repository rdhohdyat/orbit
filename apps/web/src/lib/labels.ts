import type {
  GithubSignal,
  PullRequestState,
  IssuePriority,
  IssueStatus,
  IssueType,
  IssueTransition,
  ProjectStatus,
  SprintScope,
  SprintStatus,
  WorkspaceRole,
} from '@orbit/contracts';

/** Kalimat yang sama untuk dashboard dan daftar proyek yang masih kosong. */
export function getNoProjectsMessage(canCreate: boolean): string {
  return canCreate
    ? 'Belum ada proyek. Klik Buat proyek untuk memulai.'
    : 'Anda belum ditambahkan ke proyek mana pun. Hubungi Owner atau Admin workspace.';
}

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: 'Perencanaan',
  in_progress: 'Berjalan',
  on_hold: 'Ditunda',
  completed: 'Selesai',
  archived: 'Diarsipkan',
};

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  feature: 'Feature',
  bug: 'Bug',
  task: 'Task',
};

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  backlog: 'Backlog',
  todo: 'Todo',
  in_progress: 'In Progress',
  review: 'Review',
  done: 'Done',
};

export const ISSUE_PRIORITY_LABELS: Record<IssuePriority, string> = {
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
  urgent: 'Mendesak',
};

/** Perpindahan manual tidak perlu keterangan. */
export const TRANSITION_SOURCE_LABELS: Record<IssueTransition['source'], string | null> = {
  manual: null,
  sprint_start: 'Sprint dimulai',
  sprint_close: 'Sprint ditutup',
  github: 'Diperbarui otomatis dari GitHub',
  qa: 'Keputusan QA',
};

export const PULL_REQUEST_STATE_LABELS: Record<PullRequestState, string> = {
  draft: 'Draft',
  open: 'Terbuka',
  closed: 'Ditutup',
  merged: 'Digabung',
};

export const GITHUB_SIGNAL_LABELS: Record<GithubSignal, string> = {
  awaiting_review: 'Menunggu review',
  changes_requested: 'Perlu revisi',
  checks_failed: 'Checks gagal',
  awaiting_qa: 'Menunggu QA',
};

export const SPRINT_STATUS_LABELS: Record<SprintStatus, string> = {
  planned: 'Direncanakan',
  active: 'Aktif',
  closed: 'Ditutup',
};

export const SPRINT_SCOPE_LABELS: Record<SprintScope, string> = {
  initial: 'Rencana awal',
  added: 'Tambahan',
};
