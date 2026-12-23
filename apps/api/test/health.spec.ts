import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestApp } from './create-test-app.js';

describe('GET /api/health', () => {
  let app: INestApplication<App>;

  afterEach(async () => {
    await app.close();
  });

  it('melaporkan API dan database yang berjalan', async () => {
    app = await createTestApp();

    const response = await request(app.getHttpServer()).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('mengembalikan 503 saat database tidak dapat dihubungi', async () => {
    // Port 1 tidak dipakai layanan apa pun, jadi koneksi langsung ditolak.
    app = await createTestApp({
      env: { DATABASE_URL: 'postgres://orbit:rahasia@127.0.0.1:1/orbit_test' },
    });

    const response = await request(app.getHttpServer()).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database tidak dapat dihubungi.',
    });
  });
});
