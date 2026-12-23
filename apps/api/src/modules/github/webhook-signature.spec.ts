import { describe, expect, it } from 'vitest';
import { isValidSignature } from './webhook-signature.js';

describe('isValidSignature', () => {
  // Contoh resmi dari dokumentasi GitHub.
  const secret = "It's a Secret to Everybody";
  const signature = 'sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17';

  it('menerima contoh dari dokumentasi GitHub', () => {
    expect(isValidSignature(Buffer.from('Hello, World!'), signature, secret)).toBe(true);
  });

  it('menolak isi, rahasia, atau tanda tangan yang berbeda', () => {
    expect(isValidSignature(Buffer.from('Hello, World! '), signature, secret)).toBe(false);
    expect(isValidSignature(Buffer.from('Hello, World!'), signature, 'lain')).toBe(false);
    expect(isValidSignature(Buffer.from('Hello, World!'), 'sha256=757107', secret)).toBe(false);
    expect(isValidSignature(Buffer.from('Hello, World!'), '', secret)).toBe(false);
  });
});
