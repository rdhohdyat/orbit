import type { IssueDevelopment } from '@orbit/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import { repositoryConnections } from '../src/database/schema/index.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { FakeGithub } from './fake-github.js';
import { FakeWebhookQueue } from './fake-webhook-queue.js';
import { createClient, signUp } from './test-client.js';
import type { TestClient } from './test-client.js';
import { deliver, pullRequestEvent, push } from './webhook-deliveries.js';
import type { Delivery } from './webhook-deliveries.js';
import { createProject, createWorkspace, joinWorkspace } from './workspace-fixtures.js';

type FakeRepository = ReturnType<FakeGithub['addRepository']>;

describe('Panel Development dan sinkron ulang', () => {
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

  async function linkGithub(
    client: TestClient,
    repository: FakeRepository,
    permission?: 'admin' | 'read',
  ): Promise<void> {
    const account = github.addAccount();
    if (permission) {
      account.permissions.set(repository.id, permission);
    }
    const { body } = await client.post('/api/github/authorize').send({ returnTo: '/account' });
    const state = new URL(body.url).searchParams.get('state');
    await client.get('/api/github/callback').query({ state, code: account.login }).expect(302);
  }

  function connect(client: TestClient, projectUrl: string, repository: FakeRepository) {
    return client
      .post(`${projectUrl}/github/connection`)
      .send({ installationId: repository.installationId, repositoryId: repository.id });
  }

  /** Proyek dengan issue TOK-1 dan TOK-2. Repositorinya belum dihubungkan. */
  async function createSetup() {
    const client = createClient(app);
    await signUp(client, mailbox);
    const workspace = await createWorkspace(client);
    const project = await createProject(client, workspace.id, 'TOK');
    const projectUrl = `/api/workspaces/${workspace.id}/projects/${project.id}`;
    const issueIds: string[] = [];
    for (const title of ['Tombol bayar', 'Stok']) {
      const { body } = await client.post(`${projectUrl}/issues`).send({ type: 'bug', title });
      issueIds.push(body.id);
    }
    const repository = github.addRepository();
    await linkGithub(client, repository, 'admin');
    const [first, second] = issueIds.map((id) => `${projectUrl}/issues/${id}/development`);
    return {
      client,
      workspaceId: workspace.id,
      projectId: project.id,
      projectUrl,
      repository,
      firstUrl: first ?? '',
      secondUrl: second ?? '',
    };
  }

  async function createConnected() {
    const setup = await createSetup();
    await connect(setup.client, setup.projectUrl, setup.repository).expect(201);
    return setup;
  }

  async function deliverAndProcess(delivery: Delivery): Promise<void> {
    await deliver(app, delivery).expect(202);
    await queue.runNext();
  }

  async function read(client: TestClient, url: string): Promise<IssueDevelopment> {
    return (await client.get(url).expect(200)).body as IssueDevelopment;
  }

  function listPullRequests(development: IssueDevelopment) {
    return development.activity?.pullRequests.map(({ key, state }) => `${key} ${state}`);
  }

  describe('panel', () => {
    it('membedakan belum terhubung dan belum ada aktivitas', async () => {
      const { client, projectUrl, repository, firstUrl } = await createSetup();
      expect(await read(client, firstUrl)).toEqual({
        connection: null,
        isRevoked: false,
        activity: null,
      });

      await connect(client, projectUrl, repository).expect(201);
      expect(await read(client, firstUrl)).toMatchObject({
        connection: { access: 'granted' },
        activity: { branches: [], commits: [], pullRequests: [] },
      });
    });

    it('menampilkan branch, lima commit terbaru, dan semua PR milik issue itu saja', async () => {
      const { client, repository, firstUrl, secondUrl } = await createConnected();
      const messages = Array.from({ length: 7 }, (_, index) => `Perubahan ${index}`);
      await deliverAndProcess(push(repository, 'fix/TOK-1-bayar', messages));
      for (const number of [9, 10]) {
        github.savePullRequest(repository, {
          number,
          title: `TOK-1 PR ${number}`,
          requested_reviewers: [{ login: 'rani' }],
        });
        await deliverAndProcess(pullRequestEvent(repository, number));
      }

      const { activity } = await read(client, firstUrl);
      expect(activity?.branches).toMatchObject([
        {
          key: 'fix/TOK-1-bayar',
          url: `https://github.com/${repository.full_name}/tree/fix/TOK-1-bayar`,
        },
      ]);
      expect(activity?.commits).toHaveLength(5);
      expect(activity?.pullRequests).toMatchObject([
        { key: '10', title: 'TOK-1 PR 10', state: 'open', reviewers: ['rani'] },
        { key: '9' },
      ]);
      expect((await read(client, secondUrl)).activity).toEqual({
        branches: [],
        commits: [],
        pullRequests: [],
      });
    });

    it('U-32: tanpa izin baca di GitHub, tidak ada metadata yang dikirim', async () => {
      const setup = await createConnected();
      const { client, workspaceId, projectUrl, repository, firstUrl } = setup;
      github.savePullRequest(repository, { title: 'TOK-1 Judul rahasia' });
      await deliverAndProcess(pullRequestEvent(repository));
      await deliverAndProcess(push(repository, 'fix/TOK-1-rahasia', ['Commit rahasia']));

      const member = createClient(app);
      const { email } = await signUp(member, mailbox);
      await joinWorkspace(db, workspaceId, email, 'admin');
      expect(await read(member, firstUrl)).toEqual({
        connection: { access: 'denied', reason: 'account_not_linked' },
        isRevoked: false,
        activity: null,
      });
      await linkGithub(member, repository);

      const issue = firstUrl.replace('/development', '');
      const responses = await Promise.all(
        [
          firstUrl,
          `${projectUrl}/github`,
          `${projectUrl}/issues`,
          `${projectUrl}/issues/by-number/1`,
          `${issue}/transitions`,
          `${projectUrl}/sprints`,
          projectUrl,
          `/api/workspaces/${workspaceId}/issue-search?search=TOK-1`,
          `/api/workspaces/${workspaceId}/dashboard`,
        ].map((url) => member.get(url).expect(200)),
      );
      for (const { text } of responses) {
        expect(text).not.toMatch(/rahasia/);
        expect(text).not.toContain(repository.full_name);
      }

      // Pemilik yang berhak tetap melihatnya.
      expect(JSON.stringify(await read(client, firstUrl))).toContain('Judul rahasia');
    });

    it('memutuskan koneksi menyembunyikan metadata, dan issue tetap bisa dipindahkan', async () => {
      const { client, projectUrl, repository, firstUrl } = await createConnected();
      await deliverAndProcess(push(repository, 'fix/TOK-1', []));
      await client.delete(`${projectUrl}/github/connection`).expect(204);

      expect((await read(client, firstUrl)).activity).toBeNull();
      const { body: issue } = await client.get(`${projectUrl}/issues/by-number/1`).expect(200);
      await client
        .post(`${projectUrl}/issues/${issue.id}/move`)
        .send({ toStatus: 'todo', version: issue.version })
        .expect(200);
    });

    it('issue dari proyek lain tidak bisa dibuka', async () => {
      const mine = await createConnected();
      const other = await createConnected();
      const foreignIssue = other.firstUrl.split('/issues/')[1];
      await mine.client.get(`${mine.projectUrl}/issues/${foreignIssue}`).expect(404);
      await mine.client.get(other.firstUrl).expect(404);
    });
  });

  describe('sinkron ulang', () => {
    it('menghubungkan repositori langsung mengambil PR yang terbuka', async () => {
      const { client, projectUrl, repository, firstUrl } = await createSetup();
      github.savePullRequest(repository, { number: 3, title: 'TOK-1 Terbuka' });
      github.savePullRequest(repository, { number: 2, title: 'TOK-1 Lama', state: 'closed' });
      await connect(client, projectUrl, repository).expect(201);
      expect(listPullRequests(await read(client, firstUrl))).toEqual(['3 open']);
    });

    it('gangguan ditampilkan tanpa memutuskan koneksi', async () => {
      const { client, projectId, projectUrl, repository, firstUrl } = await createConnected();
      await db
        .update(repositoryConnections)
        .set({ lastSyncedAt: null })
        .where(eq(repositoryConnections.projectId, projectId));
      github.isDown = true;
      await client.post(`${projectUrl}/github/sync`).expect(502);
      github.isDown = false;

      expect((await read(client, firstUrl)).connection).toMatchObject({
        fullName: repository.full_name,
        lastSyncedAt: null,
        hasSyncFailed: true,
      });
    });

    it('U-33: data pulih tanpa duplikasi setelah gangguan', async () => {
      const { client, projectUrl, repository, firstUrl } = await createConnected();
      github.savePullRequest(repository, { number: 5, title: 'TOK-1 Bayar' });
      github.isDown = true;
      await deliver(app, pullRequestEvent(repository, 5)).expect(202);
      while (queue.jobs.length > 0) {
        await queue.runNext();
      }
      github.isDown = false;
      expect(await read(client, firstUrl)).toMatchObject({
        connection: { hasSyncFailed: true },
        activity: { pullRequests: [] },
      });

      // PR lain digabung selama gangguan, dan webhook-nya tidak pernah sampai.
      github.savePullRequest(repository, {
        number: 6,
        title: 'TOK-1 Digabung',
        state: 'closed',
        merged_at: new Date(),
      });
      for (let round = 0; round < 2; round += 1) {
        const { body } = await client.post(`${projectUrl}/github/sync`).expect(200);
        expect(body.connection).toMatchObject({ hasSyncFailed: false });
        // Event yang gagal ikut dikerjakan lagi, sekali saja.
        expect(queue.jobs).toHaveLength(round === 0 ? 1 : 0);
        while (queue.jobs.length > 0) {
          await queue.runNext();
        }
        expect(listPullRequests(await read(client, firstUrl))).toEqual(['6 merged', '5 open']);
      }
    });

    it('PR ambigu yang ditemukan tidak ditandai dua kali', async () => {
      const { client, projectUrl, repository } = await createConnected();
      github.savePullRequest(repository, { title: 'TOK-1 dan TOK-2' });
      await client.post(`${projectUrl}/github/sync`).expect(200);
      const { body } = await client.post(`${projectUrl}/github/sync`).expect(200);
      expect(body.connection.needsReview).toHaveLength(1);

      github.savePullRequest(repository, { title: 'TOK-2 saja' });
      const after = await client.post(`${projectUrl}/github/sync`).expect(200);
      expect(after.body.connection.needsReview).toEqual([]);
    });

    it('mengenali pencabutan yang webhook-nya tidak sampai', async () => {
      const { client, projectUrl, repository } = await createConnected();
      github.uninstall(repository);
      const { body } = await client.post(`${projectUrl}/github/sync`).expect(200);
      expect(body).toEqual({ connection: null, isRevoked: true });
    });

    it('ditolak untuk Member dan proyek arsip', async () => {
      const { client, workspaceId, projectUrl } = await createConnected();
      const member = createClient(app);
      const { email } = await signUp(member, mailbox);
      const userId = await joinWorkspace(db, workspaceId, email, 'member');
      await client.put(`${projectUrl}/members/${userId}`).expect(204);
      await member.post(`${projectUrl}/github/sync`).expect(403);

      await client.post(`${projectUrl}/archive`).expect(200);
      await client.post(`${projectUrl}/github/sync`).expect(409);
    });
  });
});
