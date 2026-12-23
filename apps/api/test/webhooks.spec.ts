import { createHmac, randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import {
  githubPullRequests,
  issueDevelopmentLinks,
  issues,
  repositoryConnections,
  webhookEvents,
} from '../src/database/schema/index.js';
import { WebhookQueue } from '../src/modules/github/webhook-queue.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { WEBHOOK_SECRET, createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { FakeGithub } from './fake-github.js';
import { FakeWebhookQueue } from './fake-webhook-queue.js';
import { createClient, signUp } from './test-client.js';
import type { TestClient } from './test-client.js';
import { createProject, createWorkspace } from './workspace-fixtures.js';

type FakeRepository = ReturnType<FakeGithub['addRepository']>;

interface Delivery {
  event: string;
  body: object;
  id?: string;
  signature?: string;
}

/** Dikirim tanpa Origin dan cookie, sama seperti GitHub. */
function deliver(app: TestApp, { event, body, id = randomUUID(), signature }: Delivery) {
  // Spasi tambahan membuktikan bahwa yang diperiksa adalah byte aslinya.
  const content = JSON.stringify(body, null, 3);
  const hash = createHmac('sha256', WEBHOOK_SECRET).update(content).digest('hex');
  return request(app.getHttpServer())
    .post('/api/webhooks/github')
    .set('Content-Type', 'application/json')
    .set('X-GitHub-Event', event)
    .set('X-GitHub-Delivery', id)
    .set('X-Hub-Signature-256', signature ?? `sha256=${hash}`)
    .send(content);
}

function origin(repository: FakeRepository) {
  return { installation: { id: repository.installationId }, repository: { id: repository.id } };
}

function push(repository: FakeRepository, branch: string, messages: string[], distinct = true) {
  return {
    event: 'push',
    body: {
      ...origin(repository),
      ref: `refs/heads/${branch}`,
      deleted: false,
      commits: messages.map((message) => {
        const id = randomUUID();
        const url = `https://github.com/${repository.full_name}/commit/${id}`;
        return { id, message, url, timestamp: '2026-12-01T10:00:00+07:00', distinct };
      }),
    },
  };
}

function pullRequestEvent(repository: FakeRepository, number = 1) {
  return { event: 'pull_request', body: { ...origin(repository), action: 'edited', number } };
}

describe('Webhook GitHub', () => {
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
    github.retryAfterSeconds = undefined;
    queue.jobs.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  /** Proyek TOK dengan issue 42, 43, dan 420 yang terhubung ke satu repositori. */
  async function createSetup(target = app, database = db) {
    const client = createClient(target);
    await signUp(client, mailbox);
    const workspace = await createWorkspace(client);
    const project = await createProject(client, workspace.id, 'TOK');
    const projectUrl = `/api/workspaces/${workspace.id}/projects/${project.id}`;
    for (const number of [42, 43, 420]) {
      const { body } = await client
        .post(`${projectUrl}/issues`)
        .send({ type: 'bug', title: `Issue ${number}` })
        .expect(201);
      await database.update(issues).set({ number }).where(eq(issues.id, body.id));
    }
    const repository = github.addRepository();
    await database.insert(repositoryConnections).values({
      projectId: project.id,
      installationId: repository.installationId,
      repositoryId: repository.id,
      fullName: repository.full_name,
      defaultBranch: 'main',
    });
    return { client, projectId: project.id, projectUrl, repository };
  }

  /** Mengirim webhook lalu langsung menjalankan pekerjaannya. */
  async function deliverAndProcess(delivery: Delivery): Promise<void> {
    await deliver(app, delivery).expect(202);
    await queue.runNext();
  }

  async function listLinks(projectId: string, database = db) {
    const rows = await database
      .select({
        number: issues.number,
        type: issueDevelopmentLinks.type,
        title: issueDevelopmentLinks.title,
      })
      .from(issueDevelopmentLinks)
      .innerJoin(issues, eq(issues.id, issueDevelopmentLinks.issueId))
      .where(eq(issues.projectId, projectId));
    return rows.map((row) => `${row.number} ${row.type} ${row.title}`).sort();
  }

  async function findEvents(repository: FakeRepository, database = db) {
    return database
      .select()
      .from(webhookEvents)
      .where(eq(webhookEvents.repositoryId, repository.id))
      .orderBy(webhookEvents.receivedAt);
  }

  async function linkGithub(client: TestClient, repository: FakeRepository): Promise<void> {
    const account = github.addAccount();
    account.permissions.set(repository.id, 'admin');
    const { body } = await client.post('/api/github/authorize').send({ returnTo: '/account' });
    const state = new URL(body.url).searchParams.get('state');
    await client.get('/api/github/callback').query({ state, code: account.login }).expect(302);
  }

  describe('penerimaan', () => {
    it('U-30: tanda tangan salah ditolak tanpa menyimpan apa pun', async () => {
      const { repository, projectId } = await createSetup();
      const delivery = push(repository, 'fix/TOK-42', []);

      for (const signature of ['', 'sha256=00', `sha256=${'0'.repeat(64)}`]) {
        const { body } = await deliver(app, { ...delivery, signature }).expect(401);
        expect(body.code).toBe('INVALID_SIGNATURE');
      }
      expect(await findEvents(repository)).toEqual([]);
      expect(queue.jobs).toEqual([]);
      expect(await listLinks(projectId)).toEqual([]);
    });

    it('U-30: pasangan instalasi dan repositori yang tidak cocok diabaikan', async () => {
      const { repository, projectId } = await createSetup();
      const other = github.addRepository();
      const mismatched = { ...repository, installationId: other.installationId };

      await deliver(app, push(mismatched, 'fix/TOK-42', ['rahasia'])).expect(202);
      await deliver(app, push(other, 'fix/TOK-42', ['rahasia'])).expect(202);

      const events = [...(await findEvents(repository)), ...(await findEvents(other))];
      expect(events).toMatchObject([
        { status: 'ignored', payload: null },
        { status: 'ignored', payload: null },
      ]);
      expect(queue.jobs).toEqual([]);
      expect(await listLinks(projectId)).toEqual([]);
    });

    it('pengiriman yang sama secara bersamaan hanya dikerjakan sekali', async () => {
      const { repository } = await createSetup();
      const delivery = { ...push(repository, 'fix/TOK-42', []), id: randomUUID() };

      const responses = await Promise.all([1, 2, 3].map(() => deliver(app, delivery)));
      expect(responses.map((response) => response.status)).toEqual([202, 202, 202]);
      expect(await findEvents(repository)).toHaveLength(1);
      expect(queue.jobs).toHaveLength(1);
    });

    it('jika pekerjaan gagal diantrekan, event tidak disimpan dan GitHub diberi tahu', async () => {
      const { repository } = await createSetup();
      const send = vi.spyOn(queue, 'send').mockRejectedValueOnce(new Error('antrean mati'));

      await deliver(app, push(repository, 'fix/TOK-42', [])).expect(500);
      expect(await findEvents(repository)).toEqual([]);
      send.mockRestore();
    });

    it('ping, tag, branch yang dihapus, dan review tidak menghasilkan pekerjaan', async () => {
      const { repository } = await createSetup();
      const { body } = push(repository, 'fix/TOK-42', []);

      await deliver(app, { event: 'ping', body: { zen: 'Halo' } }).expect(202);
      await deliver(app, { event: 'push', body: { ...body, deleted: true } }).expect(202);
      await deliver(app, { event: 'push', body: { ...body, ref: 'refs/tags/TOK-42' } });
      await deliver(app, { event: 'pull_request_review', body: origin(repository) }).expect(202);
      expect(queue.jobs).toEqual([]);
      expect((await findEvents(repository)).map((event) => event.status)).toEqual([
        'ignored',
        'ignored',
        'ignored',
      ]);
    });

    it('menerima push yang lebih besar daripada batas JSON biasa', async () => {
      const { repository, projectId } = await createSetup();
      const messages = Array.from({ length: 1500 }, (_, index) => `TOK-42 perubahan ${index}`);

      await deliverAndProcess(push(repository, 'main', messages));
      expect(await listLinks(projectId)).toHaveLength(1500);
    });

    it('rute lain tetap memeriksa Origin', async () => {
      await request(app.getHttpServer()).post('/api/workspaces').send({}).expect(403);
    });
  });

  describe('push', () => {
    it('menautkan branch dan commit, lalu tidak menggandakannya', async () => {
      const { repository, projectId } = await createSetup();
      const delivery = push(repository, 'fix/TOK-42-payment-button', [
        'Cegah klik ganda\n\nLihat juga TOK-43',
        'TOK-43 Rapikan stok',
      ]);

      await deliverAndProcess(delivery);
      await deliverAndProcess(delivery);
      expect(await listLinks(projectId)).toEqual([
        '42 branch fix/TOK-42-payment-button',
        '42 commit Cegah klik ganda',
        '43 commit TOK-43 Rapikan stok',
      ]);
      expect(await findEvents(repository)).toMatchObject([
        { status: 'processed', payload: null },
        { status: 'processed', payload: null },
      ]);
    });

    it('U-24: kode lain tidak tertaut ke TOK-42, dan kode ganda ditandai', async () => {
      const { repository, projectId } = await createSetup();
      await deliverAndProcess(
        push(repository, 'main', [
          'TOK-420 Perbaiki stok',
          'TOK-42 dan TOK-43',
          'ABC-42 Proyek lain',
          'XTOK-42',
          'TOK-999 Tidak ada',
        ]),
      );

      expect(await listLinks(projectId)).toEqual(['420 commit TOK-420 Perbaiki stok']);
      expect(await findEvents(repository)).toMatchObject([
        { status: 'needs_review', reviewItems: [{ type: 'commit', title: 'TOK-42 dan TOK-43' }] },
      ]);
    });

    it('commit lama yang terbawa dari branch lain tidak ikut tertaut', async () => {
      const { repository, projectId } = await createSetup();
      await deliverAndProcess(push(repository, 'fix/TOK-42', ['Dari main'], false));
      expect(await listLinks(projectId)).toEqual(['42 branch fix/TOK-42']);
    });

    it('issue yang dihapus tidak ditautkan', async () => {
      const { repository, projectId } = await createSetup();
      await db
        .update(issues)
        .set({ deletedAt: new Date() })
        .where(and(eq(issues.projectId, projectId), eq(issues.number, 42)));
      await deliverAndProcess(push(repository, 'fix/TOK-42', []));
      expect(await listLinks(projectId)).toEqual([]);
    });
  });

  describe('pull request', () => {
    async function findPullRequest(projectId: string) {
      const [row] = await db
        .select({ pullRequest: githubPullRequests })
        .from(githubPullRequests)
        .innerJoin(
          repositoryConnections,
          eq(repositoryConnections.id, githubPullRequests.connectionId),
        )
        .where(eq(repositoryConnections.projectId, projectId));
      return row?.pullRequest;
    }

    it('memakai kondisi terbaru dari API, bukan isi webhook', async () => {
      const { repository, projectId } = await createSetup();
      github.savePullRequest(repository, { title: 'TOK-42 Tombol bayar', draft: true });
      await deliverAndProcess(pullRequestEvent(repository));
      expect(await findPullRequest(projectId)).toMatchObject({ state: 'draft', number: 1 });

      github.savePullRequest(repository, {
        title: 'TOK-43 Tombol bayar',
        state: 'closed',
        merged_at: new Date(),
        requested_reviewers: [{ login: 'rani' }],
      });
      await deliverAndProcess(pullRequestEvent(repository));
      expect(await findPullRequest(projectId)).toMatchObject({
        state: 'merged',
        reviewers: ['rani'],
      });
      // Tautan ke TOK-42 hilang karena judulnya sudah diubah.
      expect(await listLinks(projectId)).toEqual(['43 pull_request TOK-43 Tombol bayar']);
    });

    it('data yang lebih lama tidak menimpa yang baru', async () => {
      const { repository, projectId } = await createSetup();
      github.savePullRequest(repository, { title: 'TOK-42 Baru' });
      await deliverAndProcess(pullRequestEvent(repository));
      github.savePullRequest(repository, { title: 'TOK-43 Lama', updated_at: new Date(0) });
      await deliverAndProcess(pullRequestEvent(repository));

      expect(await findPullRequest(projectId)).toMatchObject({ title: 'TOK-42 Baru' });
      expect(await listLinks(projectId)).toEqual(['42 pull_request TOK-42 Baru']);
    });

    it('judul dan branch yang berbeda ditandai sampai diperbaiki', async () => {
      const { client, repository, projectId, projectUrl } = await createSetup();
      await linkGithub(client, repository);
      const head = { ref: 'fix/TOK-43', sha: 'b'.repeat(40) };
      const { html_url: url } = github.savePullRequest(repository, { title: 'TOK-42 Bayar', head });
      await deliverAndProcess(pullRequestEvent(repository));

      expect(await listLinks(projectId)).toEqual([]);
      const { body } = await client.get(`${projectUrl}/github`).expect(200);
      expect(body.connection.needsReview).toEqual([
        { type: 'pull_request', title: 'TOK-42 Bayar', url },
      ]);

      github.savePullRequest(repository, { title: 'TOK-43 Bayar', head });
      await deliverAndProcess(pullRequestEvent(repository));
      expect(await listLinks(projectId)).toEqual(['43 pull_request TOK-43 Bayar']);
      const after = await client.get(`${projectUrl}/github`).expect(200);
      expect(after.body.connection.needsReview).toEqual([]);
    });

    it('U-33: gangguan sementara dicoba lagi tanpa menggandakan data', async () => {
      const { repository, projectId } = await createSetup();
      github.savePullRequest(repository, { title: 'TOK-42 Bayar' });
      github.isDown = true;
      await deliverAndProcess(pullRequestEvent(repository));
      expect(queue.jobs).toMatchObject([{ delaySeconds: 30 }]);

      github.retryAfterSeconds = 900;
      await queue.runNext();
      expect(queue.jobs).toMatchObject([{ delaySeconds: 900 }]);

      github.isDown = false;
      await queue.runNext();
      expect(await findEvents(repository)).toMatchObject([{ status: 'processed', attempts: 2 }]);
      expect(await listLinks(projectId)).toEqual(['42 pull_request TOK-42 Bayar']);
    });

    it('berhenti setelah lima percobaan ulang', async () => {
      const { repository } = await createSetup();
      github.isDown = true;
      await deliver(app, pullRequestEvent(repository)).expect(202);
      const delays: number[] = [];
      while (queue.jobs.length > 0) {
        await queue.runNext();
        delays.push(...queue.jobs.map((job) => job.delaySeconds));
      }
      expect(delays).toEqual([30, 60, 120, 240, 480]);
      expect(await findEvents(repository)).toMatchObject([{ status: 'failed', attempts: 6 }]);
    });
  });

  describe('pencabutan akses', () => {
    it('U-34: pekerjaan yang mengantre diabaikan setelah instalasi dicabut', async () => {
      const { client, repository, projectId, projectUrl } = await createSetup();
      await deliver(app, push(repository, 'fix/TOK-42', [])).expect(202);
      const [pending] = queue.jobs.splice(0);

      github.uninstall(repository);
      await deliverAndProcess({
        event: 'installation',
        body: { action: 'deleted', installation: { id: repository.installationId } },
      });
      queue.jobs.push(...(pending ? [pending] : []));
      await queue.runNext();

      expect(await findEvents(repository)).toMatchObject([{ status: 'ignored', payload: null }]);
      expect(await listLinks(projectId)).toEqual([]);
      const connection = await client.get(`${projectUrl}/github`).expect(200);
      expect(connection.body).toEqual({ connection: null, isRevoked: true });
      const { body } = await client.get(`${projectUrl}/issues`).expect(200);
      expect(body.items ?? body).toHaveLength(3);
    });

    it('hanya repositori yang dikeluarkan yang terputus', async () => {
      const { client, repository, projectUrl } = await createSetup();
      const other = await createSetup();
      await db
        .update(repositoryConnections)
        .set({ installationId: repository.installationId })
        .where(eq(repositoryConnections.projectId, other.projectId));

      github.uninstall(repository);
      Object.assign(other.repository, { installationId: repository.installationId });
      await deliverAndProcess({
        event: 'installation_repositories',
        body: { action: 'removed', installation: { id: repository.installationId } },
      });

      expect((await client.get(`${projectUrl}/github`)).body.isRevoked).toBe(true);
      expect((await other.client.get(`${other.projectUrl}/github`)).body).toMatchObject({
        connection: { access: 'denied' },
        isRevoked: false,
      });
    });

    it('gangguan GitHub tidak dianggap sebagai pencabutan', async () => {
      const { client, repository, projectUrl } = await createSetup();
      github.isDown = true;
      await deliverAndProcess({
        event: 'installation',
        body: { action: 'suspend', installation: { id: repository.installationId } },
      });
      expect((await client.get(`${projectUrl}/github`)).body.isRevoked).toBe(false);
    });
  });

  it('dengan pg-boss asli, pekerjaan berjalan sendiri dan ikut batal bersama transaksi', async () => {
    const realApp = await createTestApp({ mailbox, github });
    try {
      const realDb = realApp.get<Database>(DATABASE);
      const { repository, projectId } = await createSetup(realApp, realDb);
      await deliver(realApp, push(repository, 'fix/TOK-42', [])).expect(202);
      await vi.waitFor(
        async () => expect(await listLinks(projectId, realDb)).toEqual(['42 branch fix/TOK-42']),
        { timeout: 8000, interval: 100 },
      );

      const eventId = randomUUID();
      await expect(
        realDb.transaction(async (tx) => {
          await realApp.get(WebhookQueue).send(eventId, tx);
          throw new Error('dibatalkan');
        }),
      ).rejects.toThrow('dibatalkan');
      const { rows } = await realDb.execute(
        `select 1 from pgboss.job where data->>'eventId' = '${eventId}'`,
      );
      expect(rows).toEqual([]);
    } finally {
      await realApp.close();
    }
  }, 20_000);

  it('tanpa kredensial GitHub, webhook ditolak', async () => {
    const plainApp = await createTestApp({ mailbox });
    try {
      const { body } = await deliver(plainApp, { event: 'ping', body: {} }).expect(409);
      expect(body.code).toBe('GITHUB_DISABLED');
    } finally {
      await plainApp.close();
    }
  });
});
