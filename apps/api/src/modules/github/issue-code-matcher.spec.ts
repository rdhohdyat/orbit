import { describe, expect, it } from 'vitest';
import { findIssueNumbers } from './issue-code-matcher.js';

describe('findIssueNumbers', () => {
  it.each([
    ['fix/TOK-42-payment-button', [42]],
    ['TOK-420 Perbaiki stok', [420]],
    ['Perbaiki tombol (TOK-42).', [42]],
    ['feat_TOK-42_tombol', [42]],
    ['TOK-42: lanjutan TOK-42', [42]],
    ['TOK-42 dan TOK-43', [42, 43]],
    ['XTOK-42', []],
    ['TOK-42b', []],
    ['TOK-042', []],
    ['tok-42', []],
    ['ABC-42', []],
    ['ABC-7 dan TOK-42', [42]],
    ['main', []],
  ])('%s', (text, expected) => {
    expect(findIssueNumbers(text, 'TOK')).toEqual(expected);
  });
});
