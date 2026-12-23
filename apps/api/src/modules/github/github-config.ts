import { createPrivateKey } from 'node:crypto';
import type { KeyObject } from 'node:crypto';
import type { Env } from '../../config/env.js';

export interface GithubConfig {
  clientId: string;
  clientSecret: string;
  /** Alamat Orbit yang dibuka GitHub setelah pengguna memberi izin. */
  callbackUrl: string;
  /** Membuktikan bahwa permintaan benar-benar datang dari GitHub App Orbit. */
  privateKey: KeyObject;
  webhookSecret: string;
  encryptionKey: Buffer;
}

/** Berisi null jika integrasi GitHub dinonaktifkan. */
export const GITHUB_CONFIG = Symbol('GITHUB_CONFIG');

export function createGithubConfig(env: Env): GithubConfig | null {
  const {
    GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET,
    GITHUB_PRIVATE_KEY,
    GITHUB_WEBHOOK_SECRET,
    TOKEN_ENCRYPTION_KEY,
  } = env;
  if (
    !GITHUB_CLIENT_ID ||
    !GITHUB_CLIENT_SECRET ||
    !GITHUB_PRIVATE_KEY ||
    !GITHUB_WEBHOOK_SECRET ||
    !TOKEN_ENCRYPTION_KEY
  ) {
    return null;
  }
  return {
    clientId: GITHUB_CLIENT_ID,
    clientSecret: GITHUB_CLIENT_SECRET,
    callbackUrl: `${env.WEB_ORIGIN}/api/github/callback`,
    privateKey: createPrivateKey(Buffer.from(GITHUB_PRIVATE_KEY, 'base64')),
    webhookSecret: GITHUB_WEBHOOK_SECRET,
    encryptionKey: Buffer.from(TOKEN_ENCRYPTION_KEY, 'base64'),
  };
}
