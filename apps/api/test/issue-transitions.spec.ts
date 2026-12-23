import { canMoveIssue, issueStatusSchema, moveNeedsReason } from '@orbit/contracts';
import { expect, it } from 'vitest';

const statuses = issueStatusSchema.options;

it('U-14: hanya perpindahan di ORBIT.md yang boleh', () => {
  const allowed = statuses.flatMap((from) =>
    statuses.filter((to) => from !== to && canMoveIssue(from, to)).map((to) => `${from} → ${to}`),
  );
  expect(allowed).toEqual([
    'backlog → todo',
    'todo → in_progress',
    'in_progress → review',
    'review → in_progress',
    'review → done',
    'done → in_progress',
  ]);
});

it('mengembalikan pekerjaan wajib disertai alasan', () => {
  const needsReason = statuses.flatMap((from) =>
    statuses.filter((to) => moveNeedsReason(from, to)).map((to) => `${from} → ${to}`),
  );
  expect(needsReason).toEqual(['review → in_progress', 'done → in_progress']);
});
