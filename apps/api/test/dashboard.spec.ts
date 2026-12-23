import { progressPercent } from '@orbit/contracts';
import type { Dashboard, Issue, IssueStatus, MyIssue } from '@orbit/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import { issues, workspaces } from '../src/database/schema/index.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { createClient, signUp } from './test-client.js';
import type { TestClient } from './test-client.js';
import { createProject, createWorkspace, joinWorkspace } from './workspace-fixtures.js';

const PAST = '2020-01-01';
const FUTURE = '2099-01-01';

describe('dashboard dan Issue saya', () => {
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

  async function newWorkspace(): Promise<string> {
    return `/api/workspaces/${(await createWorkspace(owner)).id}`;
  }

  async function newProject(url: string, key: string): Promise<string> {
    return (await createProject(owner, idOf(url), key)).id;
  }

  async function joinAsMember(url: string): Promise<{ client: TestClient; userId: string }> {
    const client = createClient(app);
    const { email } = await signUp(client, mailbox);
    return { client, userId: await joinWorkspace(db, idOf(url), email, 'member') };
  }

  /** Status diisi langsung, karena aturan perpindahan sudah diuji di tempat lain. */
  async function addIssue(
    url: string,
    projectId: string,
    title: string,
    {
      status = 'todo',
      ...fields
    }: { status?: IssueStatus } & Partial<Issue> & {
        assigneeId?: string;
      } = {},
  ): Promise<string> {
    const { body } = await owner
      .post(`${url}/projects/${projectId}/issues`)
      .send({ type: 'task', title, ...fields })
      .expect(201);
    await db.update(issues).set({ status }).where(eq(issues.id, body.id));
    return body.id;
  }

  async function getDashboard(url: string, client = owner): Promise<Dashboard> {
    return (await client.get(`${url}/dashboard`).expect(200)).body;
  }

  async function myTitles(url: string, client: TestClient, view = 'open'): Promise<string[]> {
    const { body } = await client.get(`${url}/my-issues?view=${view}`).expect(200);
    return body.map((issue: MyIssue) => issue.title);
  }

  it('U-10: 3 dari 4 issue selesai berarti 75% dan 1 terlambat', async () => {
    const url = await newWorkspace();
    const projectId = await newProject(url, 'TOK');
    await addIssue(url, projectId, 'A', { status: 'done', dueDate: PAST });
    await addIssue(url, projectId, 'B', { status: 'done' });
    await addIssue(url, projectId, 'C', { status: 'done' });
    await addIssue(url, projectId, 'D', { dueDate: PAST });

    const dashboard = await getDashboard(url);
    expect(dashboard).toMatchObject({
      openCount: 1,
      overdueCount: 1,
      projects: [{ key: 'TOK', issueCount: 4, doneCount: 3, overdueCount: 1 }],
    });
    expect(progressPercent(4, 3)).toBe(75);
  });

  it('issue yang dihapus tidak dihitung dan proyek kosong tidak punya persentase', async () => {
    const url = await newWorkspace();
    const projectId = await newProject(url, 'TOK');
    const issueId = await addIssue(url, projectId, 'Dihapus', { dueDate: PAST });
    await owner.delete(`${url}/projects/${projectId}/issues/${issueId}`).expect(204);

    const { projects } = await getDashboard(url);
    expect(projects).toMatchObject([{ issueCount: 0, doneCount: 0, overdueCount: 0 }]);
    expect(progressPercent(0, 0)).toBeNull();
    expect(progressPercent(200, 199)).toBe(99);
  });

  it('terlambat dihitung memakai tanggal di zona waktu workspace', async () => {
    const url = await newWorkspace();
    const projectId = await newProject(url, 'TOK');
    // Selisih kedua zona ini 25 jam, jadi tanggalnya selalu berbeda.
    const todayInMidway = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Pacific/Midway',
    }).format(new Date());
    await addIssue(url, projectId, 'Batas', { dueDate: todayInMidway });

    const setTimezone = (timezone: string) =>
      db
        .update(workspaces)
        .set({ timezone })
        .where(eq(workspaces.id, idOf(url)));
    await setTimezone('Pacific/Midway');
    expect((await getDashboard(url)).overdueCount).toBe(0);
    await setTimezone('Pacific/Kiritimati');
    expect((await getDashboard(url)).overdueCount).toBe(1);
  });

  it('U-11: angka untuk Member hanya dari proyek yang ia ikuti', async () => {
    const url = await newWorkspace();
    const followed = await newProject(url, 'SATU');
    const others = [await newProject(url, 'DUA'), await newProject(url, 'TIGA')];
    for (const projectId of [followed, ...others]) {
      await addIssue(url, projectId, 'Terlambat', { dueDate: PAST });
    }
    const member = await joinAsMember(url);
    expect(await getDashboard(url, member.client)).toEqual({
      projects: [],
      openCount: 0,
      overdueCount: 0,
    });

    await owner.put(`${url}/projects/${followed}/members/${member.userId}`).expect(204);
    expect(await getDashboard(url, member.client)).toMatchObject({
      openCount: 1,
      overdueCount: 1,
      projects: [{ key: 'SATU' }],
    });
    expect((await getDashboard(url)).projects).toHaveLength(3);
  });

  it('proyek arsip tidak ikut dihitung', async () => {
    const url = await newWorkspace();
    const projectId = await newProject(url, 'TOK');
    await addIssue(url, projectId, 'Lama', { dueDate: PAST });
    await owner.post(`${url}/projects/${projectId}/archive`).expect(200);

    expect(await getDashboard(url)).toEqual({ projects: [], openCount: 0, overdueCount: 0 });
  });

  it('Issue saya berisi tugas pengguna itu saja, dengan tenggat terdekat di atas', async () => {
    const url = await newWorkspace();
    const first = await newProject(url, 'SATU');
    const second = await newProject(url, 'DUA');
    const member = await joinAsMember(url);
    for (const projectId of [first, second]) {
      await owner.put(`${url}/projects/${projectId}/members/${member.userId}`).expect(204);
    }
    const mine = { assigneeId: member.userId };
    await addIssue(url, first, 'Tanpa tenggat, rendah', { ...mine, priority: 'low' });
    await addIssue(url, first, 'Tanpa tenggat, mendesak', { ...mine, priority: 'urgent' });
    await addIssue(url, first, 'Masih lama', { ...mine, dueDate: FUTURE });
    await addIssue(url, second, 'Terlambat', { ...mine, dueDate: PAST });
    await addIssue(url, first, 'Selesai', { ...mine, status: 'done' });
    await addIssue(url, first, 'Bukan tugasnya');

    expect(await myTitles(url, member.client)).toEqual([
      'Terlambat',
      'Masih lama',
      'Tanpa tenggat, mendesak',
      'Tanpa tenggat, rendah',
    ]);
    expect(await myTitles(url, member.client, 'done')).toEqual(['Selesai']);
    expect(await myTitles(url, owner)).toEqual([]);

    await owner.post(`${url}/projects/${second}/archive`).expect(200);
    expect(await myTitles(url, member.client)).not.toContain('Terlambat');
  });

  it('Issue saya tidak memuat proyek yang tidak bisa dibuka lagi', async () => {
    const url = await newWorkspace();
    const projectId = await newProject(url, 'TOK');
    const member = await joinAsMember(url);
    await owner.put(`${url}/projects/${projectId}/members/${member.userId}`).expect(204);
    const issueId = await addIssue(url, projectId, 'Rahasia', { assigneeId: member.userId });

    await owner.delete(`${url}/projects/${projectId}/members/${member.userId}`).expect(204);
    // Diisi lagi secara paksa, untuk menguji bahwa kuerinya juga memeriksa akses.
    await db.update(issues).set({ assigneeId: member.userId }).where(eq(issues.id, issueId));
    expect(await myTitles(url, member.client)).toEqual([]);
  });

  it('bukan anggota mendapat 404', async () => {
    const url = await newWorkspace();
    const stranger = createClient(app);
    await signUp(stranger, mailbox);

    await stranger.get(`${url}/dashboard`).expect(404);
    await stranger.get(`${url}/my-issues`).expect(404);
  });
});

function idOf(workspaceUrl: string): string {
  return workspaceUrl.split('/').at(-1) ?? '';
}
