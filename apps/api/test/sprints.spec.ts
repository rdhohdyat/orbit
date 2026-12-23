import type { Issue, IssueSummary, IssueTransition, Sprint, SprintReport } from '@orbit/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { createClient, signUp } from './test-client.js';
import type { TestClient } from './test-client.js';
import { createProject, createWorkspace, joinWorkspace } from './workspace-fixtures.js';

const DATES = { startDate: '2026-06-10', endDate: '2026-06-23' };

describe('sprint', () => {
  const mailbox: MailMessage[] = [];
  let app: TestApp;
  let owner: TestClient;
  let workspaceId: string;
  let projectCount = 0;

  beforeAll(async () => {
    app = await createTestApp({ mailbox });
    owner = createClient(app);
    await signUp(owner, mailbox);
    workspaceId = (await createWorkspace(owner)).id;
  });

  afterAll(async () => {
    await app.close();
  });

  /** Setiap tes memakai proyek baru, karena sprint aktif hanya boleh satu per proyek. */
  async function newProject(): Promise<string> {
    projectCount += 1;
    const project = await createProject(owner, workspaceId, `P${projectCount}`);
    return `/api/workspaces/${workspaceId}/projects/${project.id}`;
  }

  async function createIssue(url: string, title: string, fields: object = {}): Promise<Issue> {
    const response = await owner
      .post(`${url}/issues`)
      .send({ type: 'task', title, ...fields })
      .expect(201);
    return response.body;
  }

  async function createIssues(url: string, total: number): Promise<Issue[]> {
    const created: Issue[] = [];
    for (let index = 1; index <= total; index += 1) {
      created.push(await createIssue(url, `Issue ${index}`));
    }
    return created;
  }

  async function createSprint(url: string, issues: Issue[] = [], name = 'Sprint'): Promise<Sprint> {
    const { body: sprint } = await owner
      .post(`${url}/sprints`)
      .send({ name, ...DATES })
      .expect(201);
    if (issues.length > 0) {
      await addIssues(url, sprint.id, issues).expect(200);
    }
    return sprint;
  }

  function addIssues(url: string, sprintId: string, issues: Issue[]) {
    return owner
      .post(`${url}/sprints/${sprintId}/issues`)
      .send({ issueIds: issues.map((issue) => issue.id) });
  }

  async function getIssue(url: string, issue: Issue): Promise<Issue> {
    return (await owner.get(`${url}/issues/by-number/${issue.number}`).expect(200)).body;
  }

  async function getReport(url: string, sprint: Sprint): Promise<SprintReport> {
    return (await owner.get(`${url}/sprints/${sprint.id}/report`).expect(200)).body;
  }

  async function move(url: string, issue: Issue, ...path: Issue['status'][]): Promise<void> {
    for (const toStatus of path) {
      const { version } = await getIssue(url, issue);
      await owner
        .post(`${url}/issues/${issue.id}/move`)
        .send({ toStatus, version, reason: 'Uji' })
        .expect(200);
    }
  }

  it('memulai sprint memindahkan issue terpilih ke Todo dan mencatat riwayatnya', async () => {
    const url = await newProject();
    const [first, second, unplanned] = await createIssues(url, 3);
    const sprint = await createSprint(url, [second!, first!]);

    const started = await owner.post(`${url}/sprints/${sprint.id}/start`).expect(200);

    expect(started.body).toMatchObject({ status: 'active', issueCount: 2, doneCount: 0 });
    const list = await owner.get(`${url}/issues`).query({ sprint: 'active' }).expect(200);
    expect((list.body as IssueSummary[]).map(({ title, status }) => ({ title, status }))).toEqual([
      { title: 'Issue 1', status: 'todo' },
      { title: 'Issue 2', status: 'todo' },
    ]);
    expect(await getIssue(url, unplanned!)).toMatchObject({ status: 'backlog', sprint: null });
    const history = await owner.get(`${url}/issues/${first!.id}/transitions`).expect(200);
    expect(history.body as IssueTransition[]).toMatchObject([
      { fromStatus: 'backlog', toStatus: 'todo', source: 'sprint_start' },
    ]);
  });

  it('issue di sprint terencana tidak bisa dipindahkan manual', async () => {
    const url = await newProject();
    const [issue] = await createIssues(url, 1);
    const sprint = await createSprint(url, [issue!]);

    const refused = await owner
      .post(`${url}/issues/${issue!.id}/move`)
      .send({ toStatus: 'todo', version: 1 })
      .expect(409);
    expect(refused.body).toMatchObject({ code: 'ISSUE_IN_PLANNED_SPRINT' });

    await owner.delete(`${url}/sprints/${sprint.id}/issues/${issue!.id}`).expect(204);
    await move(url, issue!, 'todo');
  });

  it('U-15: dua sprint yang dimulai bersamaan hanya satu yang berhasil', async () => {
    const url = await newProject();
    const [first, second] = await createIssues(url, 2);
    const sprints = [await createSprint(url, [first!]), await createSprint(url, [second!])];

    const responses = await Promise.all(
      sprints.map((sprint) => owner.post(`${url}/sprints/${sprint.id}/start`)),
    );

    expect(responses.map((response) => response.status).toSorted()).toEqual([200, 409]);
    expect(responses.find((response) => response.status === 409)?.body).toMatchObject({
      code: 'SPRINT_ALREADY_ACTIVE',
    });
    const list = await owner.get(`${url}/sprints`).expect(200);
    expect((list.body as Sprint[]).filter((sprint) => sprint.status === 'active')).toHaveLength(1);
    const statuses = [await getIssue(url, first!), await getIssue(url, second!)].map(
      (issue) => issue.status,
    );
    expect(statuses.toSorted()).toEqual(['backlog', 'todo']);
  });

  it('U-16: menolak issue proyek lain tanpa mengubah cakupan', async () => {
    const url = await newProject();
    const otherUrl = await newProject();
    const [mine] = await createIssues(url, 1);
    const [foreign] = await createIssues(otherUrl, 1);
    const sprint = await createSprint(url);

    const refused = await addIssues(url, sprint.id, [mine!, foreign!]).expect(409);

    expect(refused.body).toMatchObject({ code: 'ISSUE_NOT_PLANNABLE' });
    expect((await getReport(url, sprint)).issues).toEqual([]);
    await owner.post(`${otherUrl}/sprints/${sprint.id}/start`).expect(404);
  });

  it('menolak issue yang sudah dijadwalkan atau tidak lagi di Backlog', async () => {
    const url = await newProject();
    const [scheduled, inTodo] = await createIssues(url, 2);
    await createSprint(url, [scheduled!]);
    await move(url, inTodo!, 'todo');
    const other = await createSprint(url);

    await addIssues(url, other.id, [scheduled!]).expect(409);
    await addIssues(url, other.id, [inTodo!]).expect(409);
  });

  it('mencatat issue yang masuk setelah sprint berjalan sebagai tambahan', async () => {
    const url = await newProject();
    const [initial, late] = await createIssues(url, 2);
    const sprint = await createSprint(url, [initial!]);
    await owner.post(`${url}/sprints/${sprint.id}/start`).expect(200);

    await addIssues(url, sprint.id, [late!]).expect(200);
    await createIssue(url, 'Dibuat di papan', { status: 'todo', sprintId: sprint.id });

    expect(await getIssue(url, late!)).toMatchObject({
      status: 'todo',
      sprint: { id: sprint.id, status: 'active' },
    });
    expect(await getReport(url, sprint)).toMatchObject({ initialCount: 1, addedCount: 2 });
    // Cakupan sprint yang sudah berjalan tidak bisa dikurangi diam-diam.
    await owner.delete(`${url}/sprints/${sprint.id}/issues/${late!.id}`).expect(409);
  });

  it('issue baru hanya bisa masuk sprint yang sedang berjalan, dan di Todo', async () => {
    const url = await newProject();
    const sprint = await createSprint(url);
    const input = { type: 'task', title: 'Baru', sprintId: sprint.id };

    await owner
      .post(`${url}/issues`)
      .send({ ...input, status: 'todo' })
      .expect(409);
    await owner
      .post(`${url}/issues`)
      .send({ ...input, status: 'backlog' })
      .expect(400);
    expect((await owner.get(`${url}/issues`).expect(200)).body).toEqual([]);
  });

  it('U-17: laporan 4 dari 6 tetap sama setelah issue berubah', async () => {
    const url = await newProject();
    const issues = await createIssues(url, 6);
    const [reopened, deleted, , , inReview, extra] = issues;
    const sprint = await createSprint(url, issues.slice(0, 5));
    await owner.post(`${url}/sprints/${sprint.id}/start`).expect(200);
    await addIssues(url, sprint.id, [extra!]).expect(200);
    for (const issue of issues.slice(0, 4)) {
      await move(url, issue, 'in_progress', 'review', 'done');
    }
    await move(url, inReview!, 'in_progress', 'review');

    await owner.post(`${url}/sprints/${sprint.id}/close`).expect(200);

    const report = await getReport(url, sprint);
    expect(report).toMatchObject({
      sprint: { status: 'closed', issueCount: 6, doneCount: 4 },
      initialCount: 5,
      addedCount: 1,
      doneCount: 4,
      unfinishedCount: 2,
    });
    expect(report.issues.map((issue) => issue.status)).toEqual([
      'done',
      'done',
      'done',
      'done',
      'review',
      'todo',
    ]);
    for (const issue of [inReview!, extra!]) {
      expect(await getIssue(url, issue)).toMatchObject({ status: 'backlog', sprint: null });
    }
    const history = await owner.get(`${url}/issues/${inReview!.id}/transitions`).expect(200);
    expect(history.body[0]).toMatchObject({
      fromStatus: 'review',
      toStatus: 'backlog',
      source: 'sprint_close',
    });

    await move(url, reopened!, 'in_progress');
    await owner.delete(`${url}/issues/${deleted!.id}`).expect(204);
    // Issue yang belum selesai boleh dijadwalkan lagi.
    await createSprint(url, [inReview!], 'Berikutnya');

    expect(await getReport(url, sprint)).toEqual(report);
  });

  it('sprint tertutup tidak bisa diubah, dimulai, atau ditutup lagi', async () => {
    const url = await newProject();
    const [issue] = await createIssues(url, 1);
    const sprint = await createSprint(url);
    const sprintUrl = `${url}/sprints/${sprint.id}`;
    await owner.post(`${sprintUrl}/close`).expect(409);
    await owner.post(`${sprintUrl}/start`).expect(200);
    await owner.post(`${sprintUrl}/close`).expect(200);

    await owner
      .put(sprintUrl)
      .send({ name: 'Diganti', ...DATES })
      .expect(409);
    await owner.post(`${sprintUrl}/start`).expect(409);
    await owner.post(`${sprintUrl}/close`).expect(409);
    await addIssues(url, sprint.id, [issue!]).expect(409);
  });

  it('issue yang dihapus keluar dari sprint yang belum ditutup', async () => {
    const url = await newProject();
    const [kept, deleted] = await createIssues(url, 2);
    const sprint = await createSprint(url, [kept!, deleted!]);

    await owner.delete(`${url}/issues/${deleted!.id}`).expect(204);
    const started = await owner.post(`${url}/sprints/${sprint.id}/start`).expect(200);

    expect(started.body).toMatchObject({ issueCount: 1 });
  });

  it('Member hanya bisa melihat sprint', async () => {
    const url = await newProject();
    const [issue] = await createIssues(url, 1);
    const sprint = await createSprint(url);
    const member = createClient(app);
    const { email } = await signUp(member, mailbox);
    const memberId = await joinWorkspace(app.get<Database>(DATABASE), workspaceId, email, 'member');
    await owner.put(`${url}/members/${memberId}`).expect(204);
    const sprintUrl = `${url}/sprints/${sprint.id}`;

    await member.get(`${url}/sprints`).expect(200);
    await member.get(`${sprintUrl}/report`).expect(200);
    await member
      .post(`${url}/sprints`)
      .send({ name: 'Baru', ...DATES })
      .expect(403);
    await member
      .post(`${sprintUrl}/issues`)
      .send({ issueIds: [issue!.id] })
      .expect(403);
    await member.post(`${sprintUrl}/start`).expect(403);
    await owner.post(`${sprintUrl}/start`).expect(200);
    await member.post(`${sprintUrl}/close`).expect(403);
    await member
      .post(`${url}/issues`)
      .send({ type: 'task', title: 'Baru', status: 'todo', sprintId: sprint.id })
      .expect(403);
  });

  it('menolak tanggal selesai sebelum tanggal mulai', async () => {
    const url = await newProject();
    await owner
      .post(`${url}/sprints`)
      .send({ name: 'Terbalik', startDate: '2026-06-23', endDate: '2026-06-10' })
      .expect(400);
  });
});
