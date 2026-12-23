import { Body, Controller, Get, Post } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ZodValidationPipe } from '../src/common/zod-validation.pipe.js';
import { Public } from '../src/modules/sessions/session.decorators.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { createClient } from './test-client.js';

const bodySchema = z.object({ name: z.string().min(1) });

/** Controller khusus tes untuk memancing setiap jenis error. */
@Public()
@Controller('test-errors')
class TestErrorsController {
  @Get('unexpected')
  unexpected(): never {
    throw new Error('password database: rahasia');
  }

  @Post('validation')
  validation(@Body(new ZodValidationPipe(bodySchema)) body: z.infer<typeof bodySchema>) {
    return body;
  }
}

describe('format error API', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp({ controllers: [TestErrorsController] });
  });

  afterAll(async () => {
    await app.close();
  });

  it('tidak membocorkan detail error yang tidak terduga', async () => {
    const response = await createClient(app).get('/api/test-errors/unexpected');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Terjadi kesalahan di server. Coba lagi nanti.',
    });
  });

  it('menyebut kolom yang tidak valid', async () => {
    const response = await createClient(app).post('/api/test-errors/validation').send({ name: '' });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: [{ path: 'name' }],
    });
  });

  it('menolak JSON yang rusak dengan 400', async () => {
    const response = await createClient(app)
      .post('/api/test-errors/validation')
      .set('Content-Type', 'application/json')
      .send('{"name":');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('memakai format yang sama untuk rute yang tidak ada', async () => {
    const response = await createClient(app).get('/api/tidak-ada');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ code: 'NOT_FOUND' });
  });
});
