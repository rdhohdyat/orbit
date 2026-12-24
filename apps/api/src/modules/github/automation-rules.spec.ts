import type { IssueStatus } from '@orbit/contracts';
import { describe, expect, it } from 'vitest';
import { decideAfterPush, decideMove, readTrigger } from './automation-rules.js';
import type { AutomationContext, AutomationTrigger } from './automation-rules.js';

const push: AutomationTrigger = { type: 'push', branch: 'fix/TOK-42' };
const ready: AutomationTrigger = { type: 'review_ready', pullRequest: '7', reason: 'PR #7 dibuka' };
const revision: AutomationTrigger = { type: 'changes_requested', pullRequest: '7' };

const openPr = { key: '7', state: 'open', reviewState: null } as const;
const revisedPr = { ...openPr, reviewState: 'changes_requested' } as const;

function context(status: IssueStatus, changes: Partial<AutomationContext> = {}): AutomationContext {
  return {
    isEnabled: true,
    isProjectArchived: false,
    isActorAllowed: true,
    defaultBranch: 'main',
    status,
    pullRequests: [],
    occurredAt: new Date('2026-12-01T10:00:00Z'),
    lastManualMoveAt: null,
    ...changes,
  };
}

const allowed = [
  { trigger: push, status: 'todo', pullRequests: [], toStatus: 'in_progress' },
  { trigger: ready, status: 'in_progress', pullRequests: [openPr], toStatus: 'review' },
  { trigger: revision, status: 'review', pullRequests: [revisedPr], toStatus: 'in_progress' },
] as const;

describe('aturan otomatisasi', () => {
  describe.each(allowed)('$trigger.type', ({ trigger, status, pullRequests, toStatus }) => {
    const base = { pullRequests: [...pullRequests] };

    it(`memindahkan ${status} ke ${toStatus} dan mencatat alasannya`, () => {
      const decision = decideMove(trigger, context(status, base));
      expect(decision).toMatchObject({ move: true, toStatus });
      expect(decision).toHaveProperty('reason', expect.stringMatching(/TOK-42|#7/));
    });

    it('tidak memindahkan dari status lain', () => {
      for (const other of ['backlog', 'todo', 'in_progress', 'review', 'done'] as const) {
        expect(decideMove(trigger, context(other, base)).move).toBe(other === status);
      }
    });

    it.each<[string, Partial<AutomationContext>]>([
      ['otomatisasi mati', { isEnabled: false }],
      ['proyek diarsipkan', { isProjectArchived: true }],
      ['pelaku tidak dikenal', { isActorAllowed: false }],
      ['dipindah manual sesudahnya', { lastManualMoveAt: new Date('2026-12-01T10:00:01Z') }],
      [
        'U-28: ada dua PR aktif',
        { pullRequests: [...pullRequests, { ...openPr, key: '8' }, { ...openPr, key: '9' }] },
      ],
    ])('diam jika %s', (_, changes) => {
      expect(decideMove(trigger, context(status, { ...base, ...changes })).move).toBe(false);
    });

    it('perpindahan manual yang lebih lama tidak menghalangi', () => {
      const lastManualMoveAt = new Date('2026-12-01T09:59:59Z');
      expect(decideMove(trigger, context(status, { ...base, lastManualMoveAt })).move).toBe(true);
    });
  });

  it('push ke branch utama bukan pekerjaan baru', () => {
    expect(decideMove({ type: 'push', branch: 'main' }, context('todo')).move).toBe(false);
  });

  it('PR yang sudah selesai tidak dihitung sebagai PR aktif', () => {
    const merged = { key: '3', state: 'merged', reviewState: null } as const;
    const pullRequests = [openPr, merged];
    expect(decideMove(ready, context('in_progress', { pullRequests })).move).toBe(true);
  });

  it('PR yang saat ini Draft, selesai, atau perlu revisi belum siap ditinjau', () => {
    for (const pullRequest of [
      { ...openPr, state: 'draft' as const },
      { ...openPr, state: 'closed' as const },
      { ...openPr, state: 'merged' as const },
      revisedPr,
    ]) {
      const pullRequests = [pullRequest];
      expect(decideMove(ready, context('in_progress', { pullRequests })).move).toBe(false);
    }
  });

  it('permintaan revisi lama diabaikan setelah review diminta ulang', () => {
    expect(decideMove(revision, context('review', { pullRequests: [openPr] })).move).toBe(false);
  });

  it('setelah push, kartu lanjut ke Review hanya jika PR-nya siap', () => {
    const after = (pullRequests: AutomationContext['pullRequests']) =>
      decideAfterPush(context('todo', { pullRequests }));
    expect(after([openPr])).toMatchObject({ move: true, toStatus: 'review' });
    expect(after([]).move).toBe(false);
    expect(after([revisedPr]).move).toBe(false);
    expect(after([{ ...openPr, state: 'draft' }]).move).toBe(false);
  });

  it('hanya aksi tertentu yang menjadi pemicu', () => {
    const common = { actorId: 1, occurredAt: null, number: 7 };
    const readAction = (action: string) =>
      readTrigger({ ...common, type: 'pull_request', action })?.type;
    for (const action of ['opened', 'reopened', 'ready_for_review', 'review_requested']) {
      expect(readAction(action)).toBe('review_ready');
    }
    for (const action of ['closed', 'converted_to_draft', 'edited', 'synchronize']) {
      expect(readAction(action)).toBeUndefined();
    }
    const review = { ...common, type: 'pull_request_review' } as const;
    expect(readTrigger({ ...review, requestsChanges: true })?.type).toBe('changes_requested');
    expect(readTrigger({ ...review, requestsChanges: false })).toBeNull();
  });
});
