import { generateKeyPairSync, randomBytes } from 'node:crypto';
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
import { GithubAppClient } from '../src/modules/github/github-app.client.js';
import { GithubClient } from '../src/modules/github/github.client.js';
import type { MailMessage, MailTransport } from '../src/modules/mail/mail.service.js';
import { WebhookQueue } from '../src/modules/github/webhook-queue.js';
import { FakeGithub } from './fake-github.js';
import { FakeWebhookQueue } from './fake-webhook-queue.js';

export const WEBHOOK_SECRET = 'rahasia-webhook-tes';

const GITHUB_ENV: Partial<Env> = {
  GITHUB_CLIENT_ID: 'client-id',
  GITHUB_CLIENT_SECRET: 'client-secret',
  GITHUB_PRIVATE_KEY: Buffer.from(
    generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({
      type: 'pkcs1',
      format: 'pem',
    }),
  ).toString('base64'),
  GITHUB_WEBHOOK_SECRET: WEBHOOK_SECRET,
  TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
};

// Kredensial di .env pengembang tidak boleh terbawa ke tes.
const NO_GITHUB_ENV: Partial<Env> = {
  GITHUB_CLIENT_ID: undefined,
  GITHUB_CLIENT_SECRET: undefined,
  GITHUB_PRIVATE_KEY: undefined,
  GITHUB_WEBHOOK_SECRET: undefined,
  TOKEN_ENCRYPTION_KEY: undefined,
};

export type TestApp = NestExpressApplication<Server>;

interface TestAppOptions {
  env?: Partial<Env>;
  controllers?: Type[];
  /** Kotak surat palsu. Email yang dikirim aplikasi dimasukkan ke sini. */
  mailbox?: MailMessage[];
  /** Mengaktifkan integrasi GitHub dengan GitHub palsu. */
  github?: FakeGithub;
  /** Tanpa ini, pg-boss dipakai jika GitHub aktif. */
  webhookQueue?: FakeWebhookQueue;
}

/** Membuat aplikasi lengkap seperti di server, tanpa port tetap dan tanpa email asli. */
export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const mailbox = options.mailbox ?? [];
  const mailTransport: MailTransport = {
    sendMail: async (message) => mailbox.push(message),
  };

  const github = options.github ?? new FakeGithub();

  const builder = Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  })
    .overrideProvider(ENV)
    .useValue({
      ...parseEnv(process.env),
      ...(options.github ? GITHUB_ENV : NO_GITHUB_ENV),
      ...options.env,
    })
    .overrideProvider(MAIL_TRANSPORT)
    .useValue(mailTransport)
    // Tes tidak pernah memanggil GitHub asli.
    .overrideProvider(GithubClient)
    .useValue(github)
    .overrideProvider(GithubAppClient)
    .useValue(github);
  if (options.webhookQueue) {
    builder.overrideProvider(WebhookQueue).useValue(options.webhookQueue);
  }
  const module = await builder.compile();

  const app = module.createNestApplication<TestApp>({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}
