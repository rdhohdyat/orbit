import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Issue, Member } from '@orbit/contracts';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { createClient, signUp, uniqueEmail } from './test-client.js';
import type { TestClient } from './test-client.js';
import { createProject, createWorkspace, joinWorkspace } from './workspace-fixtures.js';

describe('anggota workspace', () => {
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

  /** Satu workspace berisi Owner, Admin, dan Member. */
  async function createTeam() {
    const [owner, admin, member] = await Promise.all([person(), person(), person()]);
    const { id } = await createWorkspace(owner.client);
    const adminId = await joinWorkspace(db, id, admin.email, 'admin');
    const memberId = await joinWorkspace(db, id, member.email, 'member');
    const ownerId = (await listMembers(owner.client, id)).find((m) => m.role === 'owner')?.userId;
    return {
      workspaceId: id,
      url: `/api/workspaces/${id}`,
      owner: { ...owner, id: ownerId ?? '' },
      admin: { ...admin, id: adminId },
      member: { ...member, id: memberId },
    };
  }

  async function listMembers(client: TestClient, workspaceId: string): Promise<Member[]> {
    return (await client.get(`/api/workspaces/${workspaceId}/members`).expect(200)).body;
  }

  async function createIssue(client: TestClient, projectUrl: string, assigneeId: string) {
    const response = await client
      .post(`${projectUrl}/issues`)
      .send({
        title: 'Perbaiki tombol',
        description: '',
        type: 'task',
        priority: 'medium',
        status: 'todo',
        assigneeId,
        dueDate: null,
        labels: [],
      })
      .expect(201);
    return response.body as Issue;
  }

  it('Admin mengubah peran, Member tidak bisa', async () => {
    const { url, workspaceId, owner, admin, member } = await createTeam();

    await member.client.patch(`${url}/members/${admin.id}`).send({ role: 'member' }).expect(403);
    await member.client.delete(`${url}/members/${admin.id}`).expect(403);
    await admin.client.patch(`${url}/members/${member.id}`).send({ role: 'admin' }).expect(204);

    const members = await listMembers(owner.client, workspaceId);
    expect(members.find((item) => item.userId === member.id)?.role).toBe('admin');
  });

  it('melindungi Owner dari perubahan peran dan pengeluaran', async () => {
    const { url, owner, admin, member } = await createTeam();

    const demote = await admin.client
      .patch(`${url}/members/${owner.id}`)
      .send({ role: 'member' })
      .expect(409);
    expect(demote.body).toMatchObject({ code: 'OWNER_PROTECTED' });
    await admin.client.delete(`${url}/members/${owner.id}`).expect(409);
    await admin.client.patch(`${url}/members/${member.id}`).send({ role: 'owner' }).expect(400);
    await admin.client.post(`${url}/transfer-ownership`).send({ userId: admin.id }).expect(403);
  });

  it('U-05: Owner harus menunjuk pengganti sebelum keluar', async () => {
    const { url, workspaceId, owner, admin, member } = await createTeam();

    const refused = await owner.client.delete(`${url}/members/${owner.id}`).expect(409);
    expect(refused.body).toMatchObject({ code: 'OWNER_MUST_TRANSFER' });

    await owner.client.post(`${url}/transfer-ownership`).send({ userId: member.id }).expect(204);
    const roles = new Map(
      (await listMembers(admin.client, workspaceId)).map((item) => [item.userId, item.role]),
    );
    expect(roles.get(member.id)).toBe('owner');
    expect(roles.get(owner.id)).toBe('admin');

    await owner.client.delete(`${url}/members/${owner.id}`).expect(204);
    await owner.client.get(url).expect(404);
  });

  it('dua transfer bersamaan tetap menyisakan satu Owner', async () => {
    const { url, workspaceId, owner, admin, member } = await createTeam();

    const responses = await Promise.all(
      [admin.id, member.id].map((userId) =>
        owner.client.post(`${url}/transfer-ownership`).send({ userId }),
      ),
    );

    expect(responses.map((response) => response.status).toSorted()).toEqual([204, 403]);
    const members = await listMembers(admin.client, workspaceId);
    expect(members.filter((item) => item.role === 'owner')).toHaveLength(1);
  });

  it('membatalkan transfer ke orang di luar workspace', async () => {
    const { url, owner } = await createTeam();
    const other = await createTeam();

    await owner.client
      .post(`${url}/transfer-ownership`)
      .send({ userId: other.member.id })
      .expect(404);
    const workspace = await owner.client.get(url).expect(200);
    expect(workspace.body).toMatchObject({ role: 'owner' });
  });

  it('U-13: anggota yang dikeluarkan langsung kehilangan akses dan issue-nya', async () => {
    const { url, workspaceId, owner, member } = await createTeam();
    const otherWorkspace = await createWorkspace(member.client, 'Milik sendiri');
    const project = await createProject(owner.client, workspaceId, 'TOK');
    const projectUrl = `${url}/projects/${project.id}`;
    await owner.client.put(`${projectUrl}/members/${member.id}`).expect(204);
    const issue = await createIssue(owner.client, projectUrl, member.id);
    await member.client.get(projectUrl).expect(200);

    await owner.client.delete(`${url}/members/${member.id}`).expect(204);

    await member.client.get(url).expect(404);
    await member.client.get(projectUrl).expect(404);
    await member.client.get(`/api/workspaces/${otherWorkspace.id}`).expect(200);
    const saved = await owner.client
      .get(`${projectUrl}/issues/by-number/${issue.number}`)
      .expect(200);
    expect(saved.body).toMatchObject({ assignee: null });
    expect((await owner.client.get(`${projectUrl}/members`).expect(200)).body).toEqual([]);
  });

  it('Admin yang menjadi Member hanya melepas issue di proyek yang tidak diikuti', async () => {
    const { url, workspaceId, owner, admin } = await createTeam();
    const [joined, notJoined] = await Promise.all([
      createProject(owner.client, workspaceId, 'IKUT'),
      createProject(owner.client, workspaceId, 'LUAR'),
    ]);
    const joinedUrl = `${url}/projects/${joined.id}`;
    const notJoinedUrl = `${url}/projects/${notJoined.id}`;
    await owner.client.put(`${joinedUrl}/members/${admin.id}`).expect(204);
    const kept = await createIssue(owner.client, joinedUrl, admin.id);
    const released = await createIssue(owner.client, notJoinedUrl, admin.id);

    await owner.client.patch(`${url}/members/${admin.id}`).send({ role: 'member' }).expect(204);

    const keptIssue = await owner.client
      .get(`${joinedUrl}/issues/by-number/${kept.number}`)
      .expect(200);
    const releasedIssue = await owner.client
      .get(`${notJoinedUrl}/issues/by-number/${released.number}`)
      .expect(200);
    expect(keptIssue.body).toMatchObject({ assignee: { id: admin.id } });
    expect(releasedIssue.body).toMatchObject({ assignee: null });
  });

  it('undangan dari Admin yang dikeluarkan ikut dibatalkan', async () => {
    const { url, owner, admin } = await createTeam();
    await admin.client
      .post(`${url}/invitations`)
      .send({ email: uniqueEmail(), role: 'admin' })
      .expect(201);

    await owner.client.delete(`${url}/members/${admin.id}`).expect(204);

    expect((await owner.client.get(`${url}/invitations`).expect(200)).body).toEqual([]);
  });
});
