import type { AvailableRepository, WorkspaceRole } from '@orbit/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { hashSecretToken } from '../src/common/secret-token.js';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import { githubAuthorizations, githubIdentities } from '../src/database/schema/index.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { FakeGithub } from './fake-github.js';
import { FakeWebhookQueue } from './fake-webhook-queue.js';
import { createClient, signUp } from './test-client.js';
import type { TestClient } from './test-client.js';
import { createProject, createWorkspace, joinWorkspace } from './workspace-fixtures.js';

type FakeAccount = ReturnType<FakeGithub['addAccount']>;
type FakeRepository = ReturnType<FakeGithub['addRepository']>;

describe('GitHub', () => {
  const mailbox: MailMessage[] = [];
  const github = new FakeGithub();
  let app: TestApp;
  let db: Database;

  beforeAll(async () => {
    app = await createTestApp({
      mailbox,
      github,
      webhookQueue: new FakeWebhookQueue(),
    });
    db = app.get<Database>(DATABASE);
  });

  beforeEach(() => {
    github.isDown = false;
  });

  afterAll(async () => {
    await app.close();
  });

  async function newUser(): Promise<{ client: TestClient; userId: string; email: string }> {
    const client = createClient(app);
    const { email } = await signUp(client, mailbox);
    const { body } = await client.get('/api/me').expect(200);
    return { client, userId: body.id, email };
  }

  async function startLinking(client: TestClient, returnTo = '/account'): Promise<string> {
    const { body } = await client.post('/api/github/authorize').send({ returnTo }).expect(200);
    return new URL(body.url).searchParams.get('state') ?? '';
  }

  async function finishLinking(client: TestClient, query: Record<string, string>): Promise<string> {
    const response = await client.get('/api/github/callback').query(query).expect(302);
    const url = new URL(String(response.headers.location));
    return `${url.pathname}${url.search}`;
  }

  async function link(client: TestClient, account: FakeAccount): Promise<void> {
    const state = await startLinking(client);
    expect(await finishLinking(client, { state, code: account.login })).toBe(
      '/account?github=linked',
    );
  }

  /** Pemilik proyek dengan akun GitHub yang menjadi admin satu repositori. */
  async function createSetup() {
    const owner = await newUser();
    const account = github.addAccount();
    const repository = github.addRepository();
    account.permissions.set(repository.id, 'admin');
    await link(owner.client, account);
    const workspace = await createWorkspace(owner.client);
    const project = await createProject(owner.client, workspace.id, 'TOK');
    const projectUrl = `/api/workspaces/${workspace.id}/projects/${project.id}`;
    return { owner, account, repository, workspaceId: workspace.id, projectUrl };
  }

  function connect(client: TestClient, projectUrl: string, repository: FakeRepository) {
    return client
      .post(`${projectUrl}/github/connection`)
      .send({ installationId: repository.installationId, repositoryId: repository.id });
  }

  async function joinProject(setup: Awaited<ReturnType<typeof createSetup>>, role: WorkspaceRole) {
    const person = await newUser();
    await joinWorkspace(db, setup.workspaceId, person.email, role);
    if (role === 'member') {
      await setup.owner.client.put(`${setup.projectUrl}/members/${person.userId}`).expect(204);
    }
    return person;
  }

  describe('akun', () => {
    it('ditautkan, disimpan terenkripsi, lalu bisa diputuskan', async () => {
      const { client, userId } = await newUser();
      const account = github.addAccount();
      expect((await client.get('/api/github/account')).body).toEqual({
        isEnabled: true,
        login: null,
      });

      await link(client, account);
      expect((await client.get('/api/github/account')).body.login).toBe(account.login);
      const [stored] = await db
        .select()
        .from(githubIdentities)
        .where(eq(githubIdentities.userId, userId));
      expect(JSON.stringify(stored)).not.toMatch(/gh[ur]_/);

      await client.delete('/api/github/account').expect(204);
      expect((await client.get('/api/github/account')).body.login).toBeNull();
    });

    it('state hanya berlaku sekali, untuk sesi yang memulainya', async () => {
      const { client } = await newUser();
      const { client: attacker } = await newUser();
      const code = github.addAccount().login;
      const state = await startLinking(client);

      expect(await finishLinking(attacker, { state, code })).toBe('/account?github=expired');
      expect(await finishLinking(client, { state, code })).toBe('/account?github=linked');
      expect(await finishLinking(client, { state, code })).toBe('/account?github=expired');
      expect(await finishLinking(client, { code })).toBe('/account?github=expired');
    });

    it('state yang kedaluwarsa ditolak', async () => {
      const { client } = await newUser();
      const state = await startLinking(client);
      await db
        .update(githubAuthorizations)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(githubAuthorizations.stateHash, hashSecretToken(state)));

      expect(await finishLinking(client, { state, code: github.addAccount().login })).toBe(
        '/account?github=expired',
      );
    });

    it('kembali ke halaman asal, dan alamat ke situs lain ditolak', async () => {
      const { client } = await newUser();
      const state = await startLinking(client, '/w/abc/p/def/settings');
      expect(await finishLinking(client, { state, error: 'access_denied' })).toBe(
        '/w/abc/p/def/settings?github=cancelled',
      );

      for (const returnTo of ['https://jahat.id', '//jahat.id', '/\\jahat.id', 'jahat.id']) {
        await client.post('/api/github/authorize').send({ returnTo }).expect(400);
      }
    });

    it('satu akun GitHub hanya untuk satu akun Orbit', async () => {
      const first = await newUser();
      const second = await newUser();
      const shared = github.addAccount();
      const own = github.addAccount();
      await link(first.client, shared);
      await link(second.client, own);

      const state = await startLinking(second.client);
      expect(await finishLinking(second.client, { state, code: shared.login })).toBe(
        '/account?github=taken',
      );
      // Tautan lama milik pengguna kedua tidak hilang.
      expect((await second.client.get('/api/github/account')).body.login).toBe(own.login);
    });

    it('dua permintaan bersamaan hanya memperbarui token satu kali', async () => {
      const { owner, projectUrl } = await createSetup();
      await expireToken(owner.userId);
      const before = github.refreshCount;

      const url = `${projectUrl}/github/repositories`;
      const responses = await Promise.all([owner.client.get(url), owner.client.get(url)]);
      expect(responses.map((response) => response.status)).toEqual([200, 200]);
      expect(github.refreshCount - before).toBe(1);
    });

    it('izin yang dicabut di GitHub menghapus tautan', async () => {
      const { owner, account, projectUrl } = await createSetup();
      github.revokeTokens(account);

      const { body } = await owner.client.get(`${projectUrl}/github/repositories`).expect(409);
      expect(body.code).toBe('GITHUB_NOT_LINKED');
      expect((await owner.client.get('/api/github/account')).body.login).toBeNull();
    });

    it('gangguan GitHub tidak menghapus tautan', async () => {
      const { owner, account, projectUrl } = await createSetup();
      github.isDown = true;

      const { body } = await owner.client.get(`${projectUrl}/github/repositories`).expect(502);
      expect(body.code).toBe('GITHUB_UNAVAILABLE');
      expect((await owner.client.get('/api/github/account')).body.login).toBe(account.login);
    });
  });

  describe('koneksi repositori', () => {
    it('U-22: Member ditolak dan Admin yang berwenang berhasil', async () => {
      const setup = await createSetup();
      const member = await joinProject(setup, 'member');
      const admin = await joinProject(setup, 'admin');
      for (const person of [member, admin]) {
        const account = github.addAccount();
        account.permissions.set(setup.repository.id, 'admin');
        await link(person.client, account);
      }

      await member.client.get(`${setup.projectUrl}/github/repositories`).expect(403);
      await connect(member.client, setup.projectUrl, setup.repository).expect(403);
      const { body } = await connect(admin.client, setup.projectUrl, setup.repository).expect(201);
      expect(body.connection).toEqual({
        lastSyncedAt: expect.any(String),
        hasSyncFailed: false,
        isAutomationEnabled: false,
        access: 'granted',
        fullName: setup.repository.full_name,
        url: `https://github.com/${setup.repository.full_name}`,
        defaultBranch: 'main',
        needsReview: [],
      });
    });

    it('hanya menawarkan dan menerima repositori tempat pengguna menjadi admin', async () => {
      const { owner, account, repository, projectUrl } = await createSetup();
      const readOnly = github.addRepository();
      const hidden = github.addRepository();
      account.permissions.set(readOnly.id, 'read');

      const { body } = await owner.client.get(`${projectUrl}/github/repositories`).expect(200);
      expect(body.map((item: AvailableRepository) => item.fullName)).toEqual([
        repository.full_name,
      ]);
      const mismatched = { ...hidden, installationId: repository.installationId };
      for (const forbidden of [readOnly, hidden, mismatched]) {
        const response = await connect(owner.client, projectUrl, forbidden).expect(403);
        expect(response.body.code).toBe('REPOSITORY_NOT_ALLOWED');
      }
    });

    it('satu repositori hanya untuk satu proyek, tanpa membocorkan proyek itu', async () => {
      const setup = await createSetup();
      await connect(setup.owner.client, setup.projectUrl, setup.repository).expect(201);

      const other = await createSetup();
      other.account.permissions.set(setup.repository.id, 'admin');
      const { body } = await connect(other.owner.client, other.projectUrl, setup.repository).expect(
        409,
      );
      expect(body).toEqual({
        code: 'REPOSITORY_ALREADY_CONNECTED',
        message: 'Repositori ini sudah terhubung ke proyek lain di Orbit.',
      });

      await setup.owner.client.delete(`${setup.projectUrl}/github/connection`).expect(204);
      await connect(other.owner.client, other.projectUrl, setup.repository).expect(201);
    });

    it('dua koneksi bersamaan ke satu proyek hanya berhasil sekali', async () => {
      const { owner, account, repository, projectUrl } = await createSetup();
      const second = github.addRepository();
      account.permissions.set(second.id, 'admin');

      const responses = await Promise.all([
        connect(owner.client, projectUrl, repository),
        connect(owner.client, projectUrl, second),
      ]);
      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    });

    it('nama repositori disembunyikan dari orang tanpa izin baca di GitHub', async () => {
      const setup = await createSetup();
      await connect(setup.owner.client, setup.projectUrl, setup.repository).expect(201);
      const member = await joinProject(setup, 'member');
      const url = `${setup.projectUrl}/github`;

      expect((await member.client.get(url).expect(200)).body).toEqual({
        connection: { access: 'denied', reason: 'account_not_linked', isAutomationEnabled: false },
        isRevoked: false,
      });
      await link(member.client, github.addAccount());
      expect((await member.client.get(url).expect(200)).body).toEqual({
        connection: { access: 'denied', reason: 'no_permission', isAutomationEnabled: false },
        isRevoked: false,
      });

      const reader = github.addAccount();
      reader.permissions.set(setup.repository.id, 'read');
      await link(member.client, reader);
      expect((await member.client.get(url).expect(200)).body.connection.access).toBe('granted');

      // Memutuskan akun langsung berlaku walau hasil pemeriksaan masih tersimpan.
      await member.client.delete('/api/github/account').expect(204);
      expect((await member.client.get(url).expect(200)).body.connection.access).toBe('denied');
    });

    it('hasil pemeriksaan izin dipakai ulang sebentar', async () => {
      const { owner, repository, projectUrl } = await createSetup();
      await connect(owner.client, projectUrl, repository).expect(201);
      const before = github.repositoryRequests;

      await owner.client.get(`${projectUrl}/github`).expect(200);
      await owner.client.get(`${projectUrl}/github`).expect(200);
      expect(github.repositoryRequests).toBe(before);
    });

    it('proyek arsip bisa diputuskan, tetapi tidak bisa dihubungkan', async () => {
      const { owner, repository, projectUrl } = await createSetup();
      await connect(owner.client, projectUrl, repository).expect(201);
      await owner.client.post(`${projectUrl}/archive`).expect(200);

      await owner.client.delete(`${projectUrl}/github/connection`).expect(204);
      expect((await owner.client.get(`${projectUrl}/github`)).body).toEqual({
        connection: null,
        isRevoked: false,
      });
      await connect(owner.client, projectUrl, repository).expect(409);
    });
  });

  it('tanpa kredensial GitHub, aplikasi tetap menyala dan fiturnya nonaktif', async () => {
    const plainApp = await createTestApp({ mailbox });
    try {
      const client = createClient(plainApp);
      await signUp(client, mailbox);
      expect((await client.get('/api/github/account').expect(200)).body.isEnabled).toBe(false);
      const { body } = await client
        .post('/api/github/authorize')
        .send({ returnTo: '/account' })
        .expect(409);
      expect(body.code).toBe('GITHUB_DISABLED');
    } finally {
      await plainApp.close();
    }
  });

  async function expireToken(userId: string): Promise<void> {
    await db
      .update(githubIdentities)
      .set({ accessTokenExpiresAt: new Date(0) })
      .where(eq(githubIdentities.userId, userId));
  }
});
