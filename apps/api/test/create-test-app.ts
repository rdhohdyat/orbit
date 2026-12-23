import type { Server } from 'node:http';
import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { ENV } from '../src/config/config.module.js';
import { parseEnv } from '../src/config/env.js';
import type { Env } from '../src/config/env.js';
import { configureApp } from '../src/configure-app.js';
import { MAIL_TRANSPORT } from '../src/modules/mail/mail.service.js';
import type { MailMessage, MailTransport } from '../src/modules/mail/mail.service.js';

export type TestApp = NestExpressApplication<Server>;

interface TestAppOptions {
  env?: Partial<Env>;
  controllers?: Type[];
  /** Kotak surat palsu. Email yang dikirim aplikasi dimasukkan ke sini. */
  mailbox?: MailMessage[];
}

/** Membuat aplikasi lengkap seperti di server, tanpa port tetap dan tanpa email asli. */
export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const mailbox = options.mailbox ?? [];
  const mailTransport: MailTransport = {
    sendMail: async (message) => mailbox.push(message),
  };

  const module = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  })
    .overrideProvider(ENV)
    .useValue({ ...parseEnv(process.env), ...options.env })
    .overrideProvider(MAIL_TRANSPORT)
    .useValue(mailTransport)
    .compile();

  const app = module.createNestApplication<TestApp>({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}
