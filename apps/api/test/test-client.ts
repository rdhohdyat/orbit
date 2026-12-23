import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ENV } from '../src/config/config.module.js';
import type { Env } from '../src/config/env.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import type { TestApp } from './create-test-app.js';

export type TestClient = ReturnType<typeof createClient>;

/** Meniru satu browser: menyimpan cookie dan mengirim header Origin. */
export function createClient(app: TestApp) {
  return request.agent(app.getHttpServer()).set('Origin', app.get<Env>(ENV).WEB_ORIGIN);
}

/** Setiap tes memakai email sendiri agar bisa berjalan bersamaan. */
export function uniqueEmail(): string {
  return `${randomUUID()}@contoh.id`;
}

/** Mengambil token dari tautan pada email terakhir untuk alamat tersebut. */
export function getEmailedToken(mailbox: MailMessage[], email: string): string {
  const message = mailbox.findLast((mail) => mail.to === email);
  const token = message?.text.match(/token=([\w-]+)/)?.[1];
  if (!token) {
    throw new Error(`Tidak ada token yang dikirim ke ${email}`);
  }
  return token;
}

/** Membuat akun terverifikasi dan masuk dengan client yang diberikan. */
export async function signUp(
  client: TestClient,
  mailbox: MailMessage[],
  password = 'password-lama',
): Promise<{ email: string; password: string }> {
  const email = uniqueEmail();
  await client.post('/api/auth/register').send({ name: 'Budi', email, password }).expect(204);
  const token = getEmailedToken(mailbox, email);
  await client.post('/api/auth/verify-email').send({ token }).expect(204);
  await client.post('/api/auth/login').send({ email, password }).expect(204);
  return { email, password };
}
