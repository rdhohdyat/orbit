import type { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { ENV } from '../src/config/config.module.js';
import { parseEnv } from '../src/config/env.js';
import type { Env } from '../src/config/env.js';
import { configureApp } from '../src/configure-app.js';

interface TestAppOptions {
  env?: Partial<Env>;
  controllers?: Type[];
}

/** Membuat aplikasi lengkap seperti di server, tanpa membuka port tetap. */
export async function createTestApp(options: TestAppOptions = {}): Promise<INestApplication<App>> {
  const module = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  })
    .overrideProvider(ENV)
    .useValue({ ...parseEnv(process.env), ...options.env })
    .compile();

  const app = module.createNestApplication<INestApplication<App>>({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}
