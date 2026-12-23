import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import { workspaceMembers, workspaces } from '../src/database/schema/index.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { WorkspacesRepository } from '../src/modules/workspaces/workspaces.repository.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { createClient, signUp } from './test-client.js';
import { createWorkspace, joinWorkspace } from './workspace-fixtures.js';

describe('workspace', () => {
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

  async function signedInClient() {
    const client = createClient(app);
    const { email } = await signUp(client, mailbox);
    return { client, email };
  }

  it('menjadikan pembuat workspace sebagai Owner', async () => {
    const { client, email } = await signedInClient();
    const workspace = await createWorkspace(client, 'Studio Pagi');

    expect(workspace).toEqual({
      id: expect.any(String),
      name: 'Studio Pagi',
      timezone: 'Asia/Jakarta',
      role: 'owner',
    });
    const list = await client.get('/api/workspaces').expect(200);
    expect(list.body).toEqual([workspace]);
    const members = await client.get(`/api/workspaces/${workspace.id}/members`).expect(200);
    expect(members.body).toMatchObject([{ email, role: 'owner' }]);
  });

  it('U-02: membatalkan workspace jika Owner gagal disimpan', async () => {
    const { client } = await signedInClient();
    const name = `Gagal ${randomUUID()}`;
    const addMember = vi
      .spyOn(app.get(WorkspacesRepository), 'addMember')
      .mockRejectedValueOnce(new Error('Database terputus'));

    try {
      await client.post('/api/workspaces').send({ name }).expect(500);
      expect(addMember).toHaveBeenCalledOnce();
    } finally {
      addMember.mockRestore();
    }

    expect(await db.select().from(workspaces).where(eq(workspaces.name, name))).toEqual([]);
  });

  it('menyembunyikan workspace dari orang luar', async () => {
    const { client: owner } = await signedInClient();
    const { client: outsider } = await signedInClient();
    const { id } = await createWorkspace(owner);

    await outsider.get(`/api/workspaces/${id}`).expect(404);
    await outsider.get(`/api/workspaces/${id}/members`).expect(404);
    await outsider
      .put(`/api/workspaces/${id}`)
      .send({ name: 'Diambil', timezone: 'Asia/Jakarta' })
      .expect(404);
    expect((await outsider.get('/api/workspaces').expect(200)).body).toEqual([]);
  });

  it.each([
    { role: 'admin', status: 200 },
    { role: 'member', status: 403 },
  ] as const)('pengaturan oleh $role menghasilkan $status', async ({ role, status }) => {
    const { client: owner } = await signedInClient();
    const { client, email } = await signedInClient();
    const { id } = await createWorkspace(owner, 'Nama lama');
    await joinWorkspace(db, id, email, role);

    await client
      .put(`/api/workspaces/${id}`)
      .send({ name: 'Nama baru', timezone: 'Asia/Makassar' })
      .expect(status);

    const saved = await owner.get(`/api/workspaces/${id}`).expect(200);
    expect(saved.body).toMatchObject(
      status === 200
        ? { name: 'Nama baru', timezone: 'Asia/Makassar', role: 'owner' }
        : { name: 'Nama lama', timezone: 'Asia/Jakarta' },
    );
  });

  it('langsung menolak anggota yang aksesnya dicabut', async () => {
    const { client: owner } = await signedInClient();
    const { client, email } = await signedInClient();
    const { id } = await createWorkspace(owner);
    const userId = await joinWorkspace(db, id, email, 'member');
    await client.get(`/api/workspaces/${id}`).expect(200);

    await db
      .delete(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, id), eq(workspaceMembers.userId, userId)));

    await client.get(`/api/workspaces/${id}`).expect(404);
  });

  it('tidak bisa memiliki dua Owner', async () => {
    const { client: owner } = await signedInClient();
    const { email } = await signedInClient();
    const { id } = await createWorkspace(owner);

    await expect(joinWorkspace(db, id, email, 'owner')).rejects.toThrow();
  });

  it('menolak ID, nama, dan zona waktu yang tidak valid', async () => {
    const { client } = await signedInClient();
    const { id } = await createWorkspace(client);

    await client.get('/api/workspaces/bukan-uuid').expect(400);
    await client.post('/api/workspaces').send({ name: '  ' }).expect(400);
    await client
      .put(`/api/workspaces/${id}`)
      .send({ name: 'Studio', timezone: 'Asia/Atlantis' })
      .expect(400);
  });
});
