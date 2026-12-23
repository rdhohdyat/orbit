import { createHash, randomBytes } from 'node:crypto';

export interface SecretToken {
  /** Diberikan ke pengguna lewat cookie atau email. Jangan disimpan atau dicatat. */
  value: string;
  /** Disimpan di database. */
  hash: string;
}

export function createSecretToken(): SecretToken {
  const value = randomBytes(32).toString('base64url');
  return { value, hash: hashSecretToken(value) };
}

/**
 * SHA-256 cukup untuk token karena isinya acak dan panjang. Password berbeda:
 * mudah ditebak, sehingga memerlukan hash yang lambat seperti Argon2id.
 */
export function hashSecretToken(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
