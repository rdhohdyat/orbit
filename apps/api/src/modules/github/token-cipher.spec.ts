import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decryptToken, encryptToken } from './token-cipher.js';

describe('token-cipher', () => {
  const key = randomBytes(32);

  it('mengembalikan teks asli dan memakai IV berbeda setiap kali', () => {
    const first = encryptToken('ghu_rahasia', key);
    const second = encryptToken('ghu_rahasia', key);

    expect(first).not.toBe(second);
    expect(decryptToken(first, key)).toBe('ghu_rahasia');
    expect(decryptToken(second, key)).toBe('ghu_rahasia');
  });

  it('menolak nilai yang diubah dan kunci yang salah', () => {
    const data = Buffer.from(encryptToken('ghu_rahasia', key), 'base64');
    data.writeUInt8(data.readUInt8(data.length - 1) ^ 1, data.length - 1);

    expect(() => decryptToken(data.toString('base64'), key)).toThrow();
    expect(() => decryptToken(encryptToken('a', key), randomBytes(32))).toThrow();
  });
});
