import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

const validEnv = {
  DATABASE_URL: 'postgres://orbit:rahasia@localhost:5432/orbit',
  WEB_ORIGIN: 'http://localhost:3000',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
};

describe('parseEnv', () => {
  it('mengubah port menjadi angka dan mengisi nilai bawaan', () => {
    const env = parseEnv(validEnv);

    expect(env.SMTP_PORT).toBe(1025);
    expect(env.API_PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
  });

  it('menyebut semua variabel yang belum diisi', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: undefined, SMTP_HOST: '' })).toThrow(
      'Environment tidak valid atau belum diisi: DATABASE_URL, SMTP_HOST',
    );
  });

  it('GitHub boleh kosong, tetapi tidak boleh terisi sebagian', () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pem = privateKey.export({ type: 'pkcs1', format: 'pem' });
    const github = {
      GITHUB_CLIENT_ID: 'Iv1.contoh',
      GITHUB_CLIENT_SECRET: 'contoh',
      GITHUB_PRIVATE_KEY: Buffer.from(pem).toString('base64'),
      GITHUB_WEBHOOK_SECRET: 'contoh-rahasia-webhook',
      TOKEN_ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
    };

    expect(parseEnv({ ...validEnv, GITHUB_CLIENT_ID: '' }).GITHUB_CLIENT_ID).toBeUndefined();
    expect(parseEnv({ ...validEnv, ...github })).toMatchObject(github);
    expect(() => parseEnv({ ...validEnv, ...github, GITHUB_CLIENT_SECRET: '' })).toThrow(
      /: GITHUB_CLIENT_SECRET$/,
    );
    expect(() => parseEnv({ ...validEnv, ...github, TOKEN_ENCRYPTION_KEY: 'cGVuZGVr' })).toThrow(
      /: TOKEN_ENCRYPTION_KEY$/,
    );
    expect(() => parseEnv({ ...validEnv, ...github, GITHUB_PRIVATE_KEY: 'YnVrYW4=' })).toThrow(
      /: GITHUB_PRIVATE_KEY$/,
    );
  });

  it('tidak menampilkan nilai yang salah', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: 'rahasia-sekali' })).toThrow(
      /^(?!.*rahasia-sekali).*DATABASE_URL/,
    );
  });
});
