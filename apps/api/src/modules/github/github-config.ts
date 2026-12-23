import type { Env } from '../../config/env.js';

export interface GithubConfig {
  clientId: string;
  clientSecret: string;
  /** Alamat Orbit yang dibuka GitHub setelah pengguna memberi izin. */
  callbackUrl: string;
  encryptionKey: Buffer;
}

/** Berisi null jika integrasi GitHub dinonaktifkan. */
export const GITHUB_CONFIG = Symbol('GITHUB_CONFIG');

export function createGithubConfig(env: Env): GithubConfig | null {
  const { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, TOKEN_ENCRYPTION_KEY } = env;
  if (!GITHUB_CLIENT_ID || !GITHUB_CLIENT_SECRET || !TOKEN_ENCRYPTION_KEY) {
    return null;
  }
  return {
    clientId: GITHUB_CLIENT_ID,
    clientSecret: GITHUB_CLIENT_SECRET,
    callbackUrl: `${env.WEB_ORIGIN}/api/github/callback`,
    encryptionKey: Buffer.from(TOKEN_ENCRYPTION_KEY, 'base64'),
  };
}
