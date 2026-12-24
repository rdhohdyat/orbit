import type { CheckState, ChecksState } from '@orbit/contracts';

const FAILED = new Set(['failure', 'timed_out', 'cancelled', 'startup_failure', 'action_required']);

export function getCheckState(status: string, conclusion: string | null): CheckState {
  if (conclusion && FAILED.has(conclusion)) {
    return 'failed';
  }
  return status === 'completed' ? 'passed' : 'running';
}

/** Satu kegagalan sudah cukup, walau pemeriksaan lain masih berjalan. */
export function summarizeChecks(states: CheckState[]): ChecksState {
  return (
    (['failed', 'running', 'passed'] as const).find((state) => states.includes(state)) ?? 'none'
  );
}
