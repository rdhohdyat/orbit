import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import { accountTokens, sessions, users } from '../src/database/schema/index.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { createClient, getEmailedToken, signUp, uniqueEmail } from './test-client.js';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('akun dan sesi', () => {
  const mailbox: MailMessage[] = [];
  let app: TestApp;
  let db: Database;

  beforeAll(async () => {
    app = await createTestApp({ mailbox });
    db = app.get<Database>(DATABASE);
  });

  afterAll(async () => {
    await app.close();
  });

  async function findUserId(email: string): Promise<string> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    if (!user) {
      throw new Error('Pengguna tidak ditemukan');
    }
    return user.id;
  }

  describe('daftar dan verifikasi', () => {
    it('hanya mengizinkan masuk setelah email diverifikasi', async () => {
      const client = createClient(app);
      const email = uniqueEmail();
      const password = 'password-aman';
      await client.post('/api/auth/register').send({ name: 'Sari', email, password }).expect(204);

      const before = await client.post('/api/auth/login').send({ email, password });
      expect(before.status).toBe(403);
      expect(before.body).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });

      const token = getEmailedToken(mailbox, email);
      await client.post('/api/auth/verify-email').send({ token }).expect(204);
      await client.post('/api/auth/login').send({ email, password }).expect(204);

      const me = await client.get('/api/me').expect(200);
      expect(me.body).toEqual({ id: expect.any(String), name: 'Sari', email });
    });

    it('menganggap huruf besar dan kecil pada email sama', async () => {
      const client = createClient(app);
      const { email, password } = await signUp(client, mailbox);

      await client
        .post('/api/auth/login')
        .send({ email: ` ${email.toUpperCase()} `, password })
        .expect(204);
    });

    it('tidak mengubah akun terverifikasi saat emailnya didaftarkan lagi', async () => {
      const client = createClient(app);
      const { email, password } = await signUp(client, mailbox);

      await client
        .post('/api/auth/register')
        .send({ name: 'Penyusup', email, password: 'password-penyusup' })
        .expect(204);

      expect(mailbox.at(-1)?.subject).toBe('Anda sudah punya akun Orbit');
      await client.post('/api/auth/login').send({ email, password }).expect(204);
      const me = await client.get('/api/me');
      expect(me.body).toMatchObject({ name: 'Budi' });
    });

    it('mematikan tautan verifikasi lama saat meminta yang baru', async () => {
      const client = createClient(app);
      const email = uniqueEmail();
      await client
        .post('/api/auth/register')
        .send({ name: 'Sari', email, password: 'password-aman' })
        .expect(204);
      const oldToken = getEmailedToken(mailbox, email);

      await client.post('/api/auth/resend-verification').send({ email }).expect(204);
      const newToken = getEmailedToken(mailbox, email);

      await client.post('/api/auth/verify-email').send({ token: oldToken }).expect(400);
      await client.post('/api/auth/verify-email').send({ token: newToken }).expect(204);
    });

    it('menolak tautan verifikasi yang kedaluwarsa', async () => {
      const client = createClient(app);
      const email = uniqueEmail();
      await client
        .post('/api/auth/register')
        .send({ name: 'Sari', email, password: 'password-aman' })
        .expect(204);
      await db
        .update(accountTokens)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(accountTokens.userId, await findUserId(email)));

      const token = getEmailedToken(mailbox, email);
      const response = await client.post('/api/auth/verify-email').send({ token });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 'TOKEN_INVALID' });
    });
  });

  describe('masuk dan keluar', () => {
    it('memberi jawaban yang sama untuk password salah dan email tak dikenal', async () => {
      const client = createClient(app);
      const { email } = await signUp(client, mailbox);

      const wrongPassword = await client
        .post('/api/auth/login')
        .send({ email, password: 'salah-sekali' });
      const unknownEmail = await client
        .post('/api/auth/login')
        .send({ email: uniqueEmail(), password: 'salah-sekali' });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it('U-01: menolak sesi lama setelah pengguna keluar', async () => {
      const client = createClient(app);
      const { email, password } = await signUp(client, mailbox);
      const login = await client.post('/api/auth/login').send({ email, password });
      const cookie = login.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';
      // Memakai client lain agar cookie tetap ada walau browser menghapusnya.
      await createClient(app).get('/api/me').set('Cookie', cookie).expect(200);

      await client.post('/api/auth/logout').expect(204);

      const response = await createClient(app).get('/api/me').set('Cookie', cookie);
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    });

    it('melindungi cookie dan hanya menyimpan hash token', async () => {
      const client = createClient(app);
      const { email, password } = await signUp(client, mailbox);

      const login = await client.post('/api/auth/login').send({ email, password });

      const cookie = login.get('Set-Cookie')?.[0] ?? '';
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
      const token = cookie.match(/orbit_session=([^;]+)/)?.[1];
      const rows = await db
        .select()
        .from(sessions)
        .where(eq(sessions.userId, await findUserId(email)));
      expect(token).toBeDefined();
      expect(rows.map((row) => row.tokenHash)).not.toContain(token);
    });

    it('menolak sesi yang kedaluwarsa', async () => {
      const client = createClient(app);
      const { email } = await signUp(client, mailbox);
      await db
        .update(sessions)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(sessions.userId, await findUserId(email)));

      await client.get('/api/me').expect(401);
    });

    it('memperpanjang sesi yang masih dipakai', async () => {
      const client = createClient(app);
      const { email } = await signUp(client, mailbox);
      const userId = await findUserId(email);
      await db
        .update(sessions)
        .set({ expiresAt: new Date(Date.now() + DAY_MS) })
        .where(eq(sessions.userId, userId));

      const response = await client.get('/api/me').expect(200);

      const [session] = await db.select().from(sessions).where(eq(sessions.userId, userId));
      expect(session?.expiresAt.getTime()).toBeGreaterThan(Date.now() + 29 * DAY_MS);
      expect(response.get('Set-Cookie')?.[0]).toContain('orbit_session=');
    });

    it('U-18: membatasi percobaan masuk dan memberi tahu kapan boleh mencoba lagi', async () => {
      const client = createClient(app);
      const credentials = { email: uniqueEmail(), password: 'salah-sekali' };
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await client.post('/api/auth/login').send(credentials).expect(401);
      }

      const response = await client.post('/api/auth/login').send(credentials);

      expect(response.status).toBe(429);
      expect(response.body).toMatchObject({ code: 'TOO_MANY_REQUESTS' });
      expect(Number(response.get('Retry-After'))).toBeGreaterThan(0);
      // Email lain dari jaringan yang sama tidak ikut terhalang.
      await client
        .post('/api/auth/login')
        .send({ ...credentials, email: uniqueEmail() })
        .expect(401);
    });

    it('menolak perubahan yang dikirim dari situs lain', async () => {
      const client = createClient(app);
      await signUp(client, mailbox);

      const response = await client
        .patch('/api/me')
        .set('Origin', 'https://situs-jahat.example')
        .send({ name: 'Diubah' });

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ code: 'ORIGIN_NOT_ALLOWED' });
      const me = await client.get('/api/me');
      expect(me.body).toMatchObject({ name: 'Budi' });
    });
  });

  describe('reset password', () => {
    it('U-12: menerima tautan satu kali dan mengeluarkan semua perangkat', async () => {
      const client = createClient(app);
      const { email, password } = await signUp(client, mailbox);
      await client.post('/api/auth/forgot-password').send({ email }).expect(204);
      const token = getEmailedToken(mailbox, email);

      await client
        .post('/api/auth/reset-password')
        .send({ token, password: 'password-baru' })
        .expect(204);

      await client.get('/api/me').expect(401);
      await client.post('/api/auth/login').send({ email, password }).expect(401);
      const secondUse = await client
        .post('/api/auth/reset-password')
        .send({ token, password: 'password-lain' });
      expect(secondUse.status).toBe(400);
      expect(secondUse.body).toMatchObject({ code: 'TOKEN_INVALID' });
      await client.post('/api/auth/login').send({ email, password: 'password-baru' }).expect(204);
    });

    it('hanya menerima satu dari dua permintaan bersamaan', async () => {
      const client = createClient(app);
      const { email } = await signUp(client, mailbox);
      await client.post('/api/auth/forgot-password').send({ email }).expect(204);
      const token = getEmailedToken(mailbox, email);

      const responses = await Promise.all(
        ['password-satu', 'password-dua'].map((password) =>
          client.post('/api/auth/reset-password').send({ token, password }),
        ),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([204, 400]);
    });

    it('tidak menerima tautan verifikasi sebagai tautan reset', async () => {
      const client = createClient(app);
      const email = uniqueEmail();
      await client
        .post('/api/auth/register')
        .send({ name: 'Sari', email, password: 'password-aman' })
        .expect(204);
      const token = getEmailedToken(mailbox, email);

      await client
        .post('/api/auth/reset-password')
        .send({ token, password: 'password-baru' })
        .expect(400);
    });

    it('tidak memberi tahu bahwa email tidak terdaftar', async () => {
      const email = uniqueEmail();

      await createClient(app).post('/api/auth/forgot-password').send({ email }).expect(204);

      expect(mailbox.some((mail) => mail.to === email)).toBe(false);
    });
  });

  describe('profil', () => {
    it('mengubah nama', async () => {
      const client = createClient(app);
      await signUp(client, mailbox);

      await client.patch('/api/me').send({ name: ' Budi Santoso ' }).expect(200);

      const me = await client.get('/api/me');
      expect(me.body).toMatchObject({ name: 'Budi Santoso' });
    });

    it('mengganti password dan mengeluarkan perangkat lain saja', async () => {
      const laptop = createClient(app);
      const phone = createClient(app);
      const { email, password } = await signUp(laptop, mailbox);
      await phone.post('/api/auth/login').send({ email, password }).expect(204);

      const wrong = await laptop
        .post('/api/me/password')
        .send({ currentPassword: 'salah-sekali', newPassword: 'password-baru' });
      expect(wrong.body).toMatchObject({ code: 'WRONG_CURRENT_PASSWORD' });
      await laptop
        .post('/api/me/password')
        .send({ currentPassword: password, newPassword: 'password-baru' })
        .expect(204);

      await laptop.get('/api/me').expect(200);
      await phone.get('/api/me').expect(401);
    });
  });
});
