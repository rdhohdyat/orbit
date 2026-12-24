import type { Issue, IssueStatus, IssueTransition } from '@orbit/contracts';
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
import { deliver, pullRequestEvent, push, reviewEvent, sentBy } from './webhook-deliveries.js';
import type { Delivery } from './webhook-deliveries.js';
import { createProject, createWorkspace, joinWorkspace } from './workspace-fixtures.js';

const BRANCH = 'fix/TOK-1-bayar';

describe('Otomatisasi Kanban', () => {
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
    github.isDown = false;
    queue.jobs.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  /** Proyek terhubung dengan satu issue, TOK-1. */
  async function createSetup({
    status = 'todo',
    isAutomationEnabled = true,
  }: { status?: 'backlog' | 'todo'; isAutomationEnabled?: boolean } = {}) {
    const client = createClient(app);
    await signUp(client, mailbox);
    const workspace = await createWorkspace(client);
    const project = await createProject(client, workspace.id, 'TOK');
    const projectUrl = `/api/workspaces/${workspace.id}/projects/${project.id}`;
    await client
      .post(`${projectUrl}/issues`)
      .send({ type: 'bug', title: 'Bayar', status })
      .expect(201);
    const repository = github.addRepository();
    const account = await linkGithub(github, client, repository, 'admin');
    await connectRepository(client, projectUrl, repository).expect(201);
    if (isAutomationEnabled) {
      await client
        .patch(`${projectUrl}/github/connection`)
        .send({ isAutomationEnabled })
        .expect(200);
    }

    const readIssue = async () =>
      (await client.get(`${projectUrl}/issues/by-number/1`).expect(200)).body as Issue;
    const readHistory = async (reader = client) => {
      const { id } = await readIssue();
      const { body } = await reader.get(`${projectUrl}/issues/${id}/transitions`).expect(200);
      return (body as IssueTransition[]).reverse();
    };
    const moveManually = async (...path: IssueStatus[]) => {
      for (const toStatus of path) {
        const { id, version } = await readIssue();
        await client
          .post(`${projectUrl}/issues/${id}/move`)
          .send({ toStatus, version, reason: 'Manual' })
          .expect(200);
      }
    };
    /** Menyimpan kondisi PR di GitHub palsu, lalu mengirim pesannya. */
    const updatePullRequest = async (
      action: string,
      changes: Parameters<FakeGithub['savePullRequest']>[1] = {},
      sender = account.id,
    ) => {
      github.savePullRequest(repository, { title: 'TOK-1 Bayar', ...changes });
      const event = pullRequestEvent(repository, changes.number, action);
      await deliverAndProcess(sentBy(event, sender));
    };
    return {
      client,
      workspaceId: workspace.id,
      projectUrl,
      repository,
      account,
      readIssue,
      readHistory,
      moveManually,
      updatePullRequest,
    };
  }

  async function deliverAndProcess(delivery: Delivery): Promise<void> {
    await deliver(app, delivery).expect(202);
    await queue.runNext();
  }

  function summarize(history: IssueTransition[]): string[] {
    return history.map((item) => `${item.source} ${item.toStatus}: ${item.reason}`);
  }

  it('U-23: push memindahkan Todo ke In Progress satu kali, dengan pelaku dan alasannya', async () => {
    const { repository, account, client, readIssue, readHistory } = await createSetup();
    const delivery = {
      ...sentBy(push(repository, BRANCH, ['Awal']), account.id),
      id: `d-${account.id}`,
    };
    await deliverAndProcess(delivery);
    // Pengiriman yang sama tidak diantrekan lagi.
    await deliver(app, delivery).expect(202);
    expect(queue.jobs).toEqual([]);
    await deliverAndProcess(sentBy(push(repository, BRANCH, ['Lanjut']), account.id));

    expect((await readIssue()).status).toBe('in_progress');
    const history = await readHistory();
    expect(summarize(history)).toEqual([`github in_progress: Push ke branch ${BRANCH}`]);
    const { body: me } = await client.get('/api/me').expect(200);
    expect(history[0]?.actor.id).toBe(me.id);
  });

  it('U-25: Draft, siap, revisi, lalu review ulang tercatat semua', async () => {
    const { repository, account, readIssue, readHistory, updatePullRequest } = await createSetup();
    const reviewer = { login: 'peninjau' };
    await deliverAndProcess(sentBy(push(repository, BRANCH, []), account.id));
    await updatePullRequest('opened', { draft: true });
    expect((await readIssue()).status).toBe('in_progress');

    await updatePullRequest('ready_for_review');
    expect((await readIssue()).status).toBe('review');

    const reviews = [{ user: reviewer, state: 'CHANGES_REQUESTED' }];
    github.savePullRequest(repository, { title: 'TOK-1 Bayar', reviews });
    await deliverAndProcess(sentBy(reviewEvent(repository, 'changes_requested'), account.id));
    expect((await readIssue()).status).toBe('in_progress');

    // Komentar peninjau yang sama tidak membatalkan permintaan revisinya.
    reviews.push({ user: reviewer, state: 'COMMENTED' });
    github.savePullRequest(repository, { title: 'TOK-1 Bayar', reviews });
    await deliverAndProcess(sentBy(reviewEvent(repository, 'commented'), account.id));
    expect((await readIssue()).status).toBe('in_progress');

    await updatePullRequest('review_requested', { reviews, requested_reviewers: [reviewer] });
    expect((await readIssue()).status).toBe('review');
    expect(summarize(await readHistory())).toEqual([
      `github in_progress: Push ke branch ${BRANCH}`,
      'github review: PR #1 keluar dari Draft',
      'github in_progress: Revisi diminta di PR #1',
      'github review: PR #1 diminta untuk ditinjau',
    ]);
  });

  it('pesan PR yang mendahului push tetap berakhir di Review, dengan dua catatan', async () => {
    const { repository, account, readHistory, updatePullRequest } = await createSetup();
    await updatePullRequest('opened');
    expect(await readHistory()).toEqual([]);
    await deliverAndProcess(sentBy(push(repository, BRANCH, []), account.id));
    expect(summarize(await readHistory())).toEqual([
      `github in_progress: Push ke branch ${BRANCH}`,
      'github review: PR #1 siap ditinjau',
    ]);
  });

  it('U-28: PR kedua, PR ditutup, dan merge tidak memindahkan kartu', async () => {
    const { moveManually, readIssue, updatePullRequest } = await createSetup();
    await moveManually('in_progress');
    await updatePullRequest('synchronize', { number: 1 });
    await updatePullRequest('opened', { number: 2 });
    expect((await readIssue()).status).toBe('in_progress');

    await updatePullRequest('closed', { number: 2, state: 'closed' });
    expect((await readIssue()).status).toBe('in_progress');
    await updatePullRequest('reopened', { number: 1 });
    expect((await readIssue()).status).toBe('review');

    const merged = { state: 'closed', merged_at: new Date(), merge_commit_sha: 'b' } as const;
    await updatePullRequest('closed', { number: 1, ...merged });
    expect((await readIssue()).status).toBe('review');
  });

  it('U-29: otomatisasi mati secara bawaan, dan panel tetap diperbarui', async () => {
    const { client, projectUrl, repository, account, readIssue } = await createSetup({
      isAutomationEnabled: false,
    });
    await deliverAndProcess(sentBy(push(repository, BRANCH, ['Awal']), account.id));
    const issue = await readIssue();
    expect(issue.status).toBe('todo');
    const { body } = await client.get(`${projectUrl}/issues/${issue.id}/development`).expect(200);
    expect(body.activity.commits).toHaveLength(1);
  });

  it('U-31: kejadian lama tidak menimpa perpindahan manual yang lebih baru', async () => {
    const { repository, account, moveManually, readIssue } = await createSetup();
    const hourAgo = new Date(Date.now() - 3_600_000);
    await moveManually('in_progress');

    github.savePullRequest(repository, { title: 'TOK-1 Bayar' });
    const opened = pullRequestEvent(repository, 1, 'opened', hourAgo);
    await deliverAndProcess(sentBy(opened, account.id));
    expect((await readIssue()).status).toBe('in_progress');

    await moveManually('review');
    const reviews = [{ user: { login: 'peninjau' }, state: 'CHANGES_REQUESTED' }];
    github.savePullRequest(repository, { title: 'TOK-1 Bayar', reviews });
    const revision = reviewEvent(repository, 'changes_requested', hourAgo);
    await deliverAndProcess(sentBy(revision, account.id));
    expect((await readIssue()).status).toBe('review');
  });

  it('bot dan orang di luar proyek hanya memperbarui informasi', async () => {
    const { workspaceId, repository, readIssue } = await createSetup();
    // Anggota workspace, tetapi tidak diikutkan ke proyek ini.
    const outsider = createClient(app);
    const { email } = await signUp(outsider, mailbox);
    await joinWorkspace(db, workspaceId, email, 'member');
    const { id } = await linkGithub(github, outsider, repository, 'read');

    await deliverAndProcess(push(repository, BRANCH, []));
    await deliverAndProcess(sentBy(push(repository, BRANCH, []), github.addAccount().id));
    await deliverAndProcess(sentBy(push(repository, BRANCH, []), id));
    expect((await readIssue()).status).toBe('todo');
  });

  it('Backlog, branch utama, branch ambigu, dan proyek arsip tidak tersentuh', async () => {
    const backlog = await createSetup({ status: 'backlog' });
    await deliverAndProcess(sentBy(push(backlog.repository, BRANCH, []), backlog.account.id));
    expect((await backlog.readIssue()).status).toBe('backlog');

    const { client, projectUrl, repository, account, readIssue } = await createSetup();
    await client.post(`${projectUrl}/issues`).send({ type: 'bug', title: 'Lain' }).expect(201);
    await deliverAndProcess(sentBy(push(repository, 'main', ['TOK-1 Digabung']), account.id));
    await deliverAndProcess(sentBy(push(repository, 'fix/TOK-1-TOK-2', []), account.id));
    expect((await readIssue()).status).toBe('todo');

    await client.post(`${projectUrl}/archive`).expect(200);
    await deliverAndProcess(sentBy(push(repository, BRANCH, []), account.id));
    expect((await readIssue()).status).toBe('todo');
  });

  it('sinkron ulang memperbarui informasi tanpa memindahkan kartu', async () => {
    const { client, projectUrl, repository, account, moveManually, readIssue } =
      await createSetup();
    await moveManually('in_progress');
    github.savePullRequest(repository, { title: 'TOK-1 Bayar' });
    github.isDown = true;
    await deliver(app, sentBy(pullRequestEvent(repository, 1, 'opened'), account.id)).expect(202);
    while (queue.jobs.length > 0) {
      await queue.runNext();
    }
    github.isDown = false;

    await client.post(`${projectUrl}/github/sync`).expect(200);
    expect(queue.jobs).toHaveLength(1);
    await queue.runNext();
    expect((await readIssue()).status).toBe('in_progress');
  });

  it('kartu ditaruh di akhir kolom tujuan', async () => {
    const { client, projectUrl, repository, account, readIssue } = await createSetup();
    const { body: other } = await client
      .post(`${projectUrl}/issues`)
      .send({ type: 'task', title: 'Lebih dulu', status: 'todo' })
      .expect(201);
    await client
      .post(`${projectUrl}/issues/${other.id}/move`)
      .send({ toStatus: 'in_progress', version: other.version })
      .expect(200);
    await deliverAndProcess(sentBy(push(repository, BRANCH, []), account.id));

    const { body: column } = await client
      .get(`${projectUrl}/issues?status=in_progress`)
      .expect(200);
    expect(column.map((item: Issue) => item.id)).toEqual([other.id, (await readIssue()).id]);
  });

  it('U-32: alasan dari GitHub hanya terlihat oleh yang boleh membaca repositorinya', async () => {
    const setup = await createSetup();
    const { client, workspaceId, projectUrl, repository, account, readHistory } = setup;
    await deliverAndProcess(sentBy(push(repository, BRANCH, []), account.id));

    const admin = createClient(app);
    const { email } = await signUp(admin, mailbox);
    await joinWorkspace(db, workspaceId, email, 'admin');
    expect(summarize(await readHistory(admin))).toEqual(['github in_progress: ']);
    expect(summarize(await readHistory())).toEqual([
      `github in_progress: Push ke branch ${BRANCH}`,
    ]);

    // Setelah koneksi diputus, tidak ada lagi yang bisa diperiksa izinnya.
    await client.delete(`${projectUrl}/github/connection`).expect(204);
    expect(summarize(await readHistory())).toEqual(['github in_progress: ']);
  });

  it('hanya Owner dan Admin yang boleh menyalakannya, di koneksi yang aktif', async () => {
    const { client, workspaceId, projectUrl } = await createSetup();
    const url = `${projectUrl}/github/connection`;
    const input = { isAutomationEnabled: false };
    const member = createClient(app);
    const { email } = await signUp(member, mailbox);
    const userId = await joinWorkspace(db, workspaceId, email, 'member');
    await client.put(`${projectUrl}/members/${userId}`).expect(204);
    await member.patch(url).send(input).expect(403);

    const { body } = await client.patch(url).send(input).expect(200);
    expect(body.connection.isAutomationEnabled).toBe(false);
    await client.delete(url).expect(204);
    await client.patch(url).send(input).expect(409);
  });
});
