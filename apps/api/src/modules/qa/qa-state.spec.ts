import { describe, expect, it } from 'vitest';
import { getQaState } from './qa-state.js';
import type { LinkedPullRequest, QaInput } from './qa-state.js';

const merged: LinkedPullRequest = {
  connectionId: 'c',
  number: 7,
  state: 'merged',
  headSha: 'kepala-7',
  mergeCommitSha: 'gabung-7',
  mergedAt: new Date('2026-12-01T10:00:00Z'),
};
const later: LinkedPullRequest = {
  ...merged,
  number: 5,
  mergeCommitSha: 'gabung-5',
  mergedAt: new Date('2026-12-02T10:00:00Z'),
};

function check(changes: Partial<QaInput>) {
  return getQaState({ status: 'review', pullRequests: [merged], testedShas: [], ...changes });
}

describe('getQaState', () => {
  it('menunggu QA setelah PR digabung', () => {
    expect(check({})).toEqual({ connectionId: 'c', pullRequestNumber: 7, testedSha: 'gabung-7' });
  });

  it('hanya untuk kartu di Review', () => {
    for (const status of ['backlog', 'todo', 'in_progress', 'done'] as const) {
      expect(check({ status })).toBeNull();
    }
  });

  it('U-28: PR yang ditutup tanpa merge atau masih aktif tidak dianggap siap', () => {
    expect(check({ pullRequests: [] })).toBeNull();
    expect(check({ pullRequests: [{ ...merged, state: 'closed' }] })).toBeNull();
    for (const state of ['draft', 'open'] as const) {
      expect(check({ pullRequests: [merged, { ...merged, number: 8, state }] })).toBeNull();
    }
  });

  it('U-35: yang diuji adalah merge terbaru, dan keputusan lama tidak berlaku untuknya', () => {
    expect(check({ testedShas: ['gabung-7'] })).toBeNull();
    const pullRequests = [merged, later];
    expect(check({ pullRequests, testedShas: ['gabung-7'] })?.testedSha).toBe('gabung-5');
    expect(check({ pullRequests, testedShas: ['gabung-5'] })).toBeNull();
  });

  it('memakai commit terakhir PR jika commit merge tidak diketahui', () => {
    const pullRequests = [{ ...merged, mergeCommitSha: null }];
    expect(check({ pullRequests })?.testedSha).toBe('kepala-7');
  });
});
