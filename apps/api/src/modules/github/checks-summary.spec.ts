import { describe, expect, it } from 'vitest';
import { getCheckState, summarizeChecks } from './checks-summary.js';

describe('ringkasan checks', () => {
  it('membaca hasil satu pemeriksaan', () => {
    for (const conclusion of [
      'failure',
      'timed_out',
      'cancelled',
      'startup_failure',
      'action_required',
    ]) {
      expect(getCheckState('completed', conclusion)).toBe('failed');
    }
    for (const conclusion of ['success', 'neutral', 'skipped']) {
      expect(getCheckState('completed', conclusion)).toBe('passed');
    }
    for (const status of ['queued', 'in_progress', 'waiting']) {
      expect(getCheckState(status, null)).toBe('running');
    }
  });

  it('gagal lebih penting daripada berjalan, dan berjalan daripada lulus', () => {
    expect(summarizeChecks([])).toBe('none');
    expect(summarizeChecks(['passed', 'passed'])).toBe('passed');
    expect(summarizeChecks(['passed', 'running'])).toBe('running');
    expect(summarizeChecks(['running', 'failed', 'passed'])).toBe('failed');
  });
});
