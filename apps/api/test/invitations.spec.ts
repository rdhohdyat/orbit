import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Invitation, Member } from '@orbit/contracts';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import { invitations } from '../src/database/schema/index.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { createClient, getEmailedToken, signUp, uniqueEmail } from './test-client.js';
import type { TestClient } from './test-client.js';
import { createWorkspace, joinWorkspace } from './workspace-fixtures.js';

describe('undangan', () => {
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

  async function person() {
    const client = createClient(app);
    const { email } = await signUp(client, mailbox);
    return { client, email };
  }

  async function invite(client: TestClient, workspaceId: string, email: string, role = 'member') {
    const response = await client
      .post(`/api/workspaces/${workspaceId}/invitations`)
      .send({ email, role })
      .expect(201);
    return { invitation: response.body as Invitation, token: getEmailedToken(mailbox, email) };
  }

  async function memberEmails(client: TestClient, workspaceId: string): Promise<string[]> {
    const response = await client.get(`/api/workspaces/${workspaceId}/members`).expect(200);
    return (response.body as Member[]).map((member) => member.email);
  }

  it('penerima melihat undangan sebelum masuk, lalu bergabung dengan peran itu', async () => {
    const [owner, guest] = await Promise.all([person(), person()]);
    const { id } = await createWorkspace(owner.client, 'Studio Pagi');
    const { invitation, token } = await invite(owner.client, id, guest.email, 'admin');
    expect(JSON.stringify(invitation)).not.toContain(token);

    const view = await createClient(app).post('/api/invitations/view').send({ token }).expect(200);
    expect(view.body).toEqual({
      workspaceId: id,
      workspaceName: 'Studio Pagi',
      inviterName: 'Budi',
      email: guest.email,
      role: 'admin',
    });

    await createClient(app).post('/api/invitations/accept').send({ token }).expect(401);
    const joined = await guest.client.post('/api/invitations/accept').send({ token }).expect(200);
    expect(joined.body).toMatchObject({ id, role: 'admin' });
    const pending = await owner.client.get(`/api/workspaces/${id}/invitations`).expect(200);
    expect(pending.body).toEqual([]);
  });

  it('U-04: menolak akun lain dan pemakaian kedua', async () => {
    const [owner, guest, stranger] = await Promise.all([person(), person(), person()]);
    const { id } = await createWorkspace(owner.client);
    const { token } = await invite(owner.client, id, guest.email);

    const refused = await stranger.client
      .post('/api/invitations/accept')
      .send({ token })
      .expect(403);
    expect(refused.body).toMatchObject({ code: 'INVITATION_FOR_OTHER_EMAIL' });

    const attempts = await Promise.all(
      [1, 2].map(() => guest.client.post('/api/invitations/accept').send({ token })),
    );
    expect(attempts.map((attempt) => attempt.status).toSorted()).toEqual([200, 404]);
    expect((await memberEmails(owner.client, id)).toSorted()).toEqual(
      [owner.email, guest.email].toSorted(),
    );
  });

  it('kirim ulang mematikan tautan lama', async () => {
    const [owner, guest] = await Promise.all([person(), person()]);
    const { id } = await createWorkspace(owner.client);
    const { invitation, token: oldToken } = await invite(owner.client, id, guest.email);

    await owner.client
      .post(`/api/workspaces/${id}/invitations/${invitation.id}/resend`)
      .expect(201);
    const newToken = getEmailedToken(mailbox, guest.email);

    expect(newToken).not.toBe(oldToken);
    await guest.client.post('/api/invitations/accept').send({ token: oldToken }).expect(404);
    await guest.client.post('/api/invitations/accept').send({ token: newToken }).expect(200);
  });

  it('undangan yang dibatalkan, ditolak, atau kedaluwarsa tidak bisa diterima', async () => {
    const [owner, guest] = await Promise.all([person(), person()]);
    const { id } = await createWorkspace(owner.client);
    const accept = (token: string) => guest.client.post('/api/invitations/accept').send({ token });

    const cancelled = await invite(owner.client, id, guest.email);
    await owner.client
      .delete(`/api/workspaces/${id}/invitations/${cancelled.invitation.id}`)
      .expect(204);
    expect((await accept(cancelled.token)).status).toBe(404);

    const declined = await invite(owner.client, id, guest.email);
    await guest.client.post('/api/invitations/decline').send({ token: declined.token }).expect(204);
    expect((await accept(declined.token)).status).toBe(404);

    const expired = await invite(owner.client, id, guest.email);
    await db
      .update(invitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(invitations.id, expired.invitation.id));
    expect((await accept(expired.token)).status).toBe(404);

    expect(await memberEmails(owner.client, id)).toEqual([owner.email]);
  });

  it('hanya pengelola yang bisa mengundang, dan tidak sebagai Owner', async () => {
    const [owner, member, outsider] = await Promise.all([person(), person(), person()]);
    const { id } = await createWorkspace(owner.client);
    await joinWorkspace(db, id, member.email, 'member');
    const url = `/api/workspaces/${id}/invitations`;
    const input = { email: uniqueEmail(), role: 'member' };

    await member.client.get(url).expect(403);
    await member.client.post(url).send(input).expect(403);
    await outsider.client.post(url).send(input).expect(404);
    await owner.client
      .post(url)
      .send({ ...input, role: 'owner' })
      .expect(400);
    const already = await owner.client
      .post(url)
      .send({ ...input, email: member.email })
      .expect(409);
    expect(already.body).toMatchObject({ code: 'ALREADY_MEMBER' });
  });

  it('pengelola workspace lain tidak bisa membatalkan atau mengirim ulang', async () => {
    const [owner, other] = await Promise.all([person(), person()]);
    const mine = await createWorkspace(owner.client);
    const theirs = await createWorkspace(other.client);
    const { invitation } = await invite(owner.client, mine.id, uniqueEmail());
    const wrongUrl = `/api/workspaces/${theirs.id}/invitations/${invitation.id}`;

    await other.client.delete(wrongUrl).expect(404);
    await other.client.post(`${wrongUrl}/resend`).expect(404);
  });

  it('membatasi 20 undangan per jam untuk setiap workspace', async () => {
    const owner = await person();
    const [first, second] = await Promise.all([
      createWorkspace(owner.client),
      createWorkspace(owner.client),
    ]);
    const send = (workspaceId: string) =>
      owner.client
        .post(`/api/workspaces/${workspaceId}/invitations`)
        .send({ email: uniqueEmail(), role: 'member' });

    // Dikirim bersamaan untuk memastikan batasnya tidak bisa dilewati.
    const responses = await Promise.all(Array.from({ length: 21 }, () => send(first.id)));

    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(20);
    expect(statuses.filter((status) => status === 429)).toHaveLength(1);
    expect((await send(second.id)).status).toBe(201);
  });
});
