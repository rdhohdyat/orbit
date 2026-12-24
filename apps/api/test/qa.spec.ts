import type { Issue, IssueDevelopment, IssueGithub, IssueTransition } from '@orbit/contracts';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { FakeGithub } from './fake-github.js';
import { FakeWebhookQueue } from './fake-webhook-queue.js';
import { connectRepository, linkGithub } from './github-fixtures.js';
import { createClient, signUp } from './test-client.js';
import { checkRunEvent, deliver, pullRequestEvent } from './webhook-deliveries.js';
import type { Delivery } from './webhook-deliveries.js';
import { createProject, createWorkspace, joinWorkspace } from './workspace-fixtures.js';

type PullRequestChanges = Parameters<FakeGithub['savePullRequest']>[1];
type Check = NonNullable<NonNullable<PullRequestChanges['checks']>[number]>;

const SHA = 'a'.repeat(40);

function check(id: number, name: string, conclusion: string | null): Check {
  return { id, name, status: conclusion ? 'completed' : 'queued', conclusion, html_url: null };
}

function merged(number: number, minutesAgo = 0): PullRequestChanges {
  const merged_at = new Date(Date.now() - minutesAgo * 60_000);
  return { number, state: 'closed', merged_at, merge_commit_sha: `gabung-${number}` };
}

describe('Checks dan QA', () => {
  const mailbox: MailMessage[] = [];
  const github = new FakeGithub();
  const queue = new FakeWebhookQueue();
  let app: TestApp;
  let db: Database;

  beforeAll(async () => {
    app = await createTestApp({ mailbox, github, webhookQueue: queue });
    db = app.get<Database>(DATABASE);
  });

  afterEach(() => {
    queue.jobs.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  /** Proyek terhubung dengan satu issue, TOK-1, yang sudah berada di Review. */
  async function createSetup() {
    const client = createClient(app);
    await signUp(client, mailbox);
    const workspace = await createWorkspace(client);
    const project = await createProject(client, workspace.id, 'TOK');
    const projectUrl = `/api/workspaces/${workspace.id}/projects/${project.id}`;
    const { body: created } = await client
      .post(`${projectUrl}/issues`)
      .send({ type: 'bug', title: 'Bayar', status: 'todo' })
      .expect(201);
    const issueUrl = `${projectUrl}/issues/${created.id}`;
    const repository = github.addRepository();
    await linkGithub(github, client, repository, 'admin');
    await connectRepository(client, projectUrl, repository).expect(201);

    const readIssue = async () =>
      (await client.get(`${projectUrl}/issues/by-number/1`).expect(200)).body as Issue;
    const move = async (toStatus: string) =>
      client
        .post(`${issueUrl}/move`)
        .send({ toStatus, version: (await readIssue()).version, reason: 'Manual' });
    const updatePullRequest = async (changes: PullRequestChanges) => {
      github.savePullRequest(repository, { title: 'TOK-1 Bayar', ...changes });
      await deliverAndProcess(pullRequestEvent(repository, changes.number));
    };
    const submitQa = async (input: object, reader = client) =>
      reader
        .post(`${issueUrl}/qa`)
        .send({ result: 'passed', version: (await readIssue()).version, ...input });
    const readActivity = async () => {
      const { body } = await client.get(`${issueUrl}/development`).expect(200);
      const { activity } = body as IssueDevelopment;
      if (!activity) {
        throw new Error('Aktivitas tidak terbaca');
      }
      return activity;
    };
    const readBoard = async () =>
      (await client.get(`${projectUrl}/github/issues`).expect(200)).body as IssueGithub[];

    await move('in_progress');
    await move('review');
    return {
      client,
      workspaceId: workspace.id,
      projectUrl,
      issueUrl,
      repository,
      readIssue,
      move,
      updatePullRequest,
      submitQa,
      readActivity,
      readBoard,
    };
  }

  async function deliverAndProcess(delivery: Delivery): Promise<void> {
    await deliver(app, delivery).expect(202);
    await queue.runNext();
  }

  describe('checks', () => {
    it('hasil terbaru tampil di panel dan papan tanpa memindahkan kartu', async () => {
      const setup = await createSetup();
      const { repository, readIssue, readActivity, readBoard, updatePullRequest } = setup;
      await updatePullRequest({});
      expect((await readActivity()).pullRequests[0]?.checks).toEqual({ state: 'none', items: [] });

      // Dua aplikasi boleh memakai nama yang sama.
      const checks = [check(1, 'tes', 'success'), check(2, 'tes', 'failure')];
      github.savePullRequest(repository, { title: 'TOK-1 Bayar', checks });
      await deliverAndProcess(checkRunEvent(repository, SHA));

      expect((await readActivity()).pullRequests[0]?.checks).toEqual({
        state: 'failed',
        items: [
          { key: '1', name: 'tes', url: null, state: 'passed' },
          { key: '2', name: 'tes', url: null, state: 'failed' },
        ],
      });
      expect(await readBoard()).toEqual([
        {
          issueId: (await readIssue()).id,
          pullRequest: { key: '1', state: 'open', reviewState: null, checks: 'failed' },
          signals: ['awaiting_review', 'checks_failed'],
        },
      ]);
      expect((await readIssue()).status).toBe('review');
    });

    it('U-26: hasil lulus dari commit lama tidak menutupi kegagalan commit terbaru', async () => {
      const { repository, readActivity, updatePullRequest } = await createSetup();
      await updatePullRequest({ checks: [check(1, 'tes', 'success')] });
      expect((await readActivity()).pullRequests[0]?.checks.state).toBe('passed');

      const sha = 'b'.repeat(40);
      const checks = [check(2, 'tes', 'failure')];
      await updatePullRequest({ head: { ref: 'perbaikan', sha }, checks });
      await deliverAndProcess(checkRunEvent(repository, SHA));
      expect((await readActivity()).pullRequests[0]?.checks).toMatchObject({
        state: 'failed',
        items: [{ key: '2' }],
      });
    });
  });

  describe('QA', () => {
    it('U-27: setelah merge kartu tetap Review, lalu Done setelah lulus QA', async () => {
      const setup = await createSetup();
      const { client, issueUrl, readIssue, readActivity, readBoard, move, submitQa } = setup;
      await setup.updatePullRequest(merged(1));
      expect((await readIssue()).status).toBe('review');
      expect((await readActivity()).pendingQa).toEqual({ pullRequest: '1', testedSha: 'gabung-1' });
      expect((await readBoard())[0]?.signals).toEqual(['awaiting_qa']);

      const blocked = await move('done');
      expect([blocked.status, blocked.body.code]).toEqual([409, 'QA_DECISION_REQUIRED']);

      const response = await submitQa({ testedSha: 'gabung-1' });
      expect([response.status, response.body.status]).toEqual([200, 'done']);
      expect((await readActivity()).pendingQa).toBeNull();
      expect((await readBoard())[0]?.signals).toEqual([]);
      const history = await client.get(`${issueUrl}/transitions`).expect(200);
      expect((history.body as IssueTransition[])[0]).toMatchObject({ source: 'qa', reason: '' });
    });

    it('U-35: setelah gagal, merge baru memerlukan keputusan baru', async () => {
      const setup = await createSetup();
      const { readIssue, readActivity, move, submitQa, updatePullRequest } = setup;
      await updatePullRequest(merged(1, 5));

      const withoutReason = await submitQa({ result: 'failed', testedSha: 'gabung-1' });
      expect(withoutReason.status).toBe(400);
      const failed = { result: 'failed', reason: 'Masih dobel', testedSha: 'gabung-1' };
      expect((await submitQa(failed)).body.status).toBe('in_progress');

      await move('review');
      expect((await readActivity()).pendingQa).toBeNull();
      await updatePullRequest(merged(2));
      expect((await readActivity()).pendingQa?.testedSha).toBe('gabung-2');

      const outdated = await submitQa({ testedSha: 'gabung-1' });
      expect([outdated.status, outdated.body.code]).toEqual([409, 'QA_VERSION_OUTDATED']);
      expect((await readIssue()).status).toBe('review');
      expect((await submitQa({ testedSha: 'gabung-2' })).body.status).toBe('done');
    });

    it('U-28: PR ditutup atau PR lain yang masih aktif tidak dianggap siap QA', async () => {
      const { readActivity, updatePullRequest, submitQa } = await createSetup();
      await updatePullRequest({ number: 1, state: 'closed' });
      expect((await readActivity()).pendingQa).toBeNull();
      await updatePullRequest(merged(2));
      await updatePullRequest({ number: 3 });
      expect((await readActivity()).pendingQa).toBeNull();
      expect((await submitQa({ testedSha: 'gabung-2' })).status).toBe(409);
    });

    it('dua keputusan bersamaan hanya diterima satu', async () => {
      const { client, issueUrl, readIssue, updatePullRequest } = await createSetup();
      await updatePullRequest(merged(1));
      const { version } = await readIssue();
      const input = { result: 'passed', testedSha: 'gabung-1', version };
      const responses = await Promise.all(
        [1, 2].map(() => client.post(`${issueUrl}/qa`).send(input)),
      );
      expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    });

    it('memerlukan izin baca repositori, dan papan tidak memuat apa pun tanpa izin itu', async () => {
      const { workspaceId, projectUrl, updatePullRequest, submitQa } = await createSetup();
      await updatePullRequest(merged(1));
      const admin = createClient(app);
      const { email } = await signUp(admin, mailbox);
      await joinWorkspace(db, workspaceId, email, 'admin');

      const response = await submitQa({ testedSha: 'gabung-1' }, admin);
      expect([response.status, response.body.code]).toEqual([403, 'REPOSITORY_ACCESS_REQUIRED']);
      expect((await admin.get(`${projectUrl}/github/issues`).expect(200)).body).toEqual([]);
    });

    it('tanpa PR atau setelah koneksi diputus, kartu bisa diselesaikan manual', async () => {
      const plain = await createSetup();
      expect((await plain.move('done')).status).toBe(200);

      const { client, projectUrl, updatePullRequest, move } = await createSetup();
      await updatePullRequest(merged(1));
      await client.delete(`${projectUrl}/github/connection`).expect(204);
      expect((await move('done')).status).toBe(200);
    });

    it('laporan mengunci pekerjaan yang belum lolos QA saat sprint ditutup', async () => {
      const { client, projectUrl, updatePullRequest, move, readIssue } = await createSetup();
      const { body: issue } = await client
        .post(`${projectUrl}/issues`)
        .send({ type: 'task', title: 'Sprint', status: 'backlog' })
        .expect(201);
      const { body: sprint } = await client
        .post(`${projectUrl}/sprints`)
        .send({ name: 'Satu', startDate: '2026-12-01', endDate: '2026-12-14' })
        .expect(201);
      const sprintUrl = `${projectUrl}/sprints/${sprint.id}`;
      await client
        .post(`${sprintUrl}/issues`)
        .send({ issueIds: [issue.id] })
        .expect(200);
      await client.post(`${sprintUrl}/start`).expect(200);
      let { version } = (await client.get(`${projectUrl}/issues/by-number/2`)).body;
      for (const toStatus of ['in_progress', 'review']) {
        const moved = await client
          .post(`${projectUrl}/issues/${issue.id}/move`)
          .send({ toStatus, version })
          .expect(200);
        version = moved.body.version;
      }
      await updatePullRequest({ ...merged(1), title: 'TOK-2 Sprint' });

      const readReport = async () =>
        (await client.get(`${sprintUrl}/report`).expect(200)).body.issues;
      const expected = [
        { code: 'TOK-2', title: 'Sprint', scope: 'initial', status: 'review', isAwaitingQa: true },
      ];
      expect(await readReport()).toEqual(expected);
      await client.post(`${sprintUrl}/close`).expect(200);
      expect(await readReport()).toEqual(expected);

      // Issue di luar sprint tidak ikut terpengaruh.
      expect((await readIssue()).status).toBe('review');
      expect((await move('done')).status).toBe(200);
    });
  });
});
