import { describe, expect, it } from 'vitest';
import { getSignals } from './issue-signals.js';

const open = { state: 'open', reviewState: null, checks: { state: 'failed' } } as const;

describe('getSignals', () => {
  it('dua PR dengan masalah yang sama dihitung satu kali', () => {
    expect(getSignals([open, open], false)).toEqual(['awaiting_review', 'checks_failed']);
  });

  it('Draft tidak menunggu review, dan PR yang selesai tidak dihitung', () => {
    expect(getSignals([{ ...open, state: 'draft' }], false)).toEqual(['checks_failed']);
    expect(getSignals([{ ...open, state: 'merged' }], true)).toEqual(['awaiting_qa']);
  });

  it('PR yang sudah diputuskan peninjau tidak lagi menunggu review', () => {
    const checks = { state: 'passed' } as const;
    expect(getSignals([{ ...open, checks, reviewState: 'approved' }], false)).toEqual([]);
    expect(getSignals([{ ...open, checks, reviewState: 'changes_requested' }], false)).toEqual([
      'changes_requested',
    ]);
  });
});
