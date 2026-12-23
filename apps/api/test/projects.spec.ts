import type { Project, ProjectPage, WorkspaceRole } from '@orbit/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import { projectMembers, projects } from '../src/database/schema/index.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { createClient, signUp } from './test-client.js';
import type { TestClient } from './test-client.js';
import { createProject, createWorkspace, joinWorkspace } from './workspace-fixtures.js';

const CHANGES = {
  name: 'Toko Baru',
  description: 'Catatan',
  status: 'in_progress',
  startDate: '2026-08-01',
  dueDate: '2026-08-31',
};

describe('proyek', () => {
  const mailbox: MailMessage[] = [];
  let app: TestApp;
  let db: Database;
  let owner: TestClient;

  beforeAll(async () => {
    app = await createTestApp({ mailbox });
    db = app.get<Database>(DATABASE);
    owner = createClient(app);
    await signUp(owner, mailbox);
  });

  afterAll(async () => {
    await app.close();
  });

  async function addPerson(workspaceId: string, role: WorkspaceRole) {
    const client = createClient(app);
    const { email } = await signUp(client, mailbox);
    return { client, userId: await joinWorkspace(db, workspaceId, email, role) };
  }

  async function listKeys(client: TestClient, workspaceId: string, query = ''): Promise<string[]> {
    const response = await client.get(`/api/workspaces/${workspaceId}/projects${query}`);
    expect(response.status).toBe(200);
    return (response.body as ProjectPage).items.map((project) => project.key);
  }

  it('membuat proyek dengan kunci huruf besar yang unik per workspace', async () => {
    const workspace = await createWorkspace(owner);
    const other = await createWorkspace(owner);

    const project = await createProject(owner, workspace.id, 'tok', 'Toko Online');
    expect(project).toMatchObject({ key: 'TOK', name: 'Toko Online', status: 'planning' });

    const duplicate = await owner
      .post(`/api/workspaces/${workspace.id}/projects`)
      .send({ key: 'TOK', name: 'Lain' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toMatchObject({ code: 'PROJECT_KEY_TAKEN' });
    await createProject(owner, other.id, 'TOK');
  });

  it('U-06: Member tidak bisa membuat atau mengubah proyek', async () => {
    const { id } = await createWorkspace(owner);
    const project = await createProject(owner, id, 'TOK');
    const { client: member, userId } = await addPerson(id, 'member');
    const url = `/api/workspaces/${id}/projects`;
    await owner.put(`${url}/${project.id}/members/${userId}`).expect(204);

    await member.post(url).send({ key: 'BARU', name: 'Baru' }).expect(403);
    await member.put(`${url}/${project.id}`).send(CHANGES).expect(403);
    await member.post(`${url}/${project.id}/archive`).expect(403);
    await member.delete(`${url}/${project.id}/members/${userId}`).expect(403);

    expect(await listKeys(owner, id)).toEqual(['TOK']);
    expect((await owner.get(`${url}/${project.id}`)).body).toEqual(project);
  });

  it('U-03: ID proyek dari workspace lain tidak mengembalikan data', async () => {
    const mine = await createWorkspace(owner);
    const stranger = createClient(app);
    await signUp(stranger, mailbox);
    const theirs = await createWorkspace(stranger);
    const secret = await createProject(stranger, theirs.id, 'RHS', 'Rahasia');

    // Termasuk saat ID proyek asing dipasangkan dengan workspace sendiri.
    for (const workspaceId of [theirs.id, mine.id]) {
      const url = `/api/workspaces/${workspaceId}/projects/${secret.id}`;
      const response = await owner.get(url);
      expect(response.status).toBe(404);
      expect(response.text).not.toContain('Rahasia');
      await owner.get(`${url}/members`).expect(404);
      await owner.put(url).send(CHANGES).expect(404);
      await owner.post(`${url}/archive`).expect(404);
    }
    const saved = await stranger.get(`/api/workspaces/${theirs.id}/projects/${secret.id}`);
    expect(saved.body).toEqual(secret);
  });

  it('Member hanya melihat proyek yang diikuti, Admin melihat semua', async () => {
    const { id } = await createWorkspace(owner);
    const followed = await createProject(owner, id, 'IKUT');
    const hidden = await createProject(owner, id, 'LAIN');
    const { client: member, userId } = await addPerson(id, 'member');
    const { client: admin } = await addPerson(id, 'admin');
    const url = `/api/workspaces/${id}/projects`;
    await admin.put(`${url}/${followed.id}/members/${userId}`).expect(204);
    await admin.put(`${url}/${followed.id}/members/${userId}`).expect(204);

    const page = await member.get(url).expect(200);
    expect(page.body).toEqual({ items: [followed], total: 1 });
    await member.get(`${url}/${hidden.id}`).expect(404);
    expect(await listKeys(admin, id)).toEqual(['IKUT', 'LAIN']);

    await owner.delete(`${url}/${followed.id}/members/${userId}`).expect(204);
    await member.get(`${url}/${followed.id}`).expect(404);
  });

  it('hanya menerima anggota workspace sebagai anggota proyek', async () => {
    const { id } = await createWorkspace(owner);
    const project = await createProject(owner, id, 'TOK');
    const other = await createWorkspace(owner);
    const { userId } = await addPerson(other.id, 'member');

    const response = await owner.put(
      `/api/workspaces/${id}/projects/${project.id}/members/${userId}`,
    );
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'NOT_WORKSPACE_MEMBER' });
    // Database ikut menolak seandainya pemeriksaan di atas terlewat.
    await expect(
      db.insert(projectMembers).values({ workspaceId: id, projectId: project.id, userId }),
    ).rejects.toThrow();
  });

  it('proyek arsip hanya bisa dibaca', async () => {
    const { id } = await createWorkspace(owner);
    const project = await createProject(owner, id, 'TOK');
    const { userId } = await addPerson(id, 'member');
    const url = `/api/workspaces/${id}/projects/${project.id}`;
    await owner.post(`${url}/archive`).expect(200);

    for (const response of [
      await owner.put(url).send(CHANGES),
      await owner.post(`${url}/archive`),
      await owner.put(`${url}/members/${userId}`),
    ]) {
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ code: 'PROJECT_ARCHIVED' });
    }
    expect((await owner.get(url).expect(200)).body).toMatchObject({ status: 'archived' });
    expect(await listKeys(owner, id)).toEqual([]);
    expect(await listKeys(owner, id, '?status=archived')).toEqual(['TOK']);
  });

  it('menyimpan perubahan dan menolak isian yang tidak sah', async () => {
    const { id } = await createWorkspace(owner);
    const project = await createProject(owner, id, 'TOK');
    const url = `/api/workspaces/${id}/projects/${project.id}`;

    const saved = await owner.put(url).send(CHANGES).expect(200);
    expect(saved.body).toEqual({ id: project.id, key: 'TOK', ...CHANGES });

    for (const invalid of [
      { ...CHANGES, dueDate: '2026-07-31' },
      { ...CHANGES, status: 'archived' },
      { ...CHANGES, key: 'BARU' },
    ]) {
      await owner.put(url).send(invalid).expect(400);
    }
    expect((await owner.get(url)).body).toEqual(saved.body);
  });

  it('mencari, menyaring, dan membagi daftar per halaman', async () => {
    const { id } = await createWorkspace(owner);
    await db.insert(projects).values(
      Array.from({ length: 21 }, (_, index) => ({
        workspaceId: id,
        key: `P${index}`,
        name: `Proyek ${String(index).padStart(2, '0')}`,
      })),
    );
    const special: Project = await createProject(owner, id, 'DISKON', 'Promo 50%');

    const url = `/api/workspaces/${id}/projects`;
    const first = (await owner.get(url)).body as ProjectPage;
    const second = (await owner.get(`${url}?page=2`)).body as ProjectPage;
    expect([first.items.length, second.items.length, first.total]).toEqual([20, 2, 22]);
    const ids = new Set([...first.items, ...second.items].map((project) => project.id));
    expect(ids.size).toBe(22);

    // Tanda % dicari apa adanya, bukan sebagai "cocok dengan semua".
    expect(await listKeys(owner, id, '?search=%25')).toEqual([special.key]);
    expect(await listKeys(owner, id, '?search=diskon')).toEqual([special.key]);
    expect(await listKeys(owner, id, '?status=completed')).toEqual([]);
    await owner.get(`${url}?page=0`).expect(400);
  });
});
