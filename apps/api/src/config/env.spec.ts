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

  it('tidak menampilkan nilai yang salah', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: 'rahasia-sekali' })).toThrow(
      /^(?!.*rahasia-sekali).*DATABASE_URL/,
    );
  });
});
