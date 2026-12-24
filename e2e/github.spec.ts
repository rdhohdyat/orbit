import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createProjectWithIssues } from './issue-fixtures.js';
import { signInAsDemo } from './page-helpers.js';

const REPOSITORY = { installationId: 7, repositoryId: 42, fullName: 'studio-pagi/toko-online' };

/**
 * Tes ini memeriksa tampilannya saja. Balasan API untuk GitHub ditiru, karena
 * server tes tidak punya kredensial. Aturannya diuji di apps/api/test/github.spec.ts.
 */
async function mockGithub(
  page: Page,
  state: { login: string | null; connection: unknown; isRevoked?: boolean },
) {
  await page.route('**/api/github/account', async (route) => {
    if (route.request().method() === 'DELETE') {
      state.login = null;
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: { isEnabled: true, login: state.login } });
  });
  await page.route('**/projects/*/github', (route) =>
    route.fulfill({ json: { connection: state.connection, isRevoked: state.isRevoked ?? false } }),
  );
  await page.route('**/projects/*/github/repositories', (route) =>
    route.fulfill({ json: [REPOSITORY] }),
  );
  await page.route('**/projects/*/github/connection', async (route) => {
    if (route.request().method() === 'DELETE') {
      state.connection = null;
      return route.fulfill({ status: 204 });
    }
    state.connection = {
      access: 'granted',
      fullName: REPOSITORY.fullName,
      url: `https://github.com/${REPOSITORY.fullName}`,
      defaultBranch: 'main',
      needsReview: [],
      lastSyncedAt: null,
      hasSyncFailed: false,
      isAutomationEnabled: false,
    };
    return route.fulfill({
      status: 201,
      json: { connection: state.connection, isRevoked: state.isRevoked ?? false },
    });
  });
}

test('tanpa kredensial, halaman menjelaskan bahwa GitHub nonaktif', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  await page.goto('/account');
  await expect(page.getByRole('region', { name: 'GitHub' })).toContainText('belum diaktifkan');
});

test('Owner menghubungkan lalu memutuskan repositori', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, []);
  await mockGithub(page, { login: 'rani-dev', connection: null });
  await page.goto(`${project}/settings?github=linked`);

  const section = page.getByRole('region', { name: 'GitHub' });
  await expect(section).toContainText('Akun GitHub sudah ditautkan.');
  await section.getByLabel('Repositori').selectOption(REPOSITORY.fullName);
  await section.getByRole('button', { name: 'Hubungkan' }).click();
  await expect(section.getByRole('link', { name: REPOSITORY.fullName })).toHaveAttribute(
    'href',
    `https://github.com/${REPOSITORY.fullName}`,
  );

  await section.getByRole('button', { name: 'Putuskan' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Putuskan' }).click();
  await expect(section.getByLabel('Repositori')).toBeVisible();
});

test('tanpa akun GitHub, pengguna diarahkan ke halaman izin GitHub', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, []);
  await mockGithub(page, {
    login: null,
    connection: {
      access: 'denied',
      isAutomationEnabled: false,
      reason: 'account_not_linked',
    },
  });
  await page.route('https://github.com/**', (route) => route.fulfill({ body: 'Izin GitHub' }));
  await page.route('**/api/github/authorize', (route) => {
    expect(route.request().postDataJSON()).toEqual({ returnTo: `${project}/settings` });
    return route.fulfill({ json: { url: 'https://github.com/login/oauth/authorize?state=x' } });
  });

  await page.goto(`${project}/settings?github=cancelled`);
  const section = page.getByRole('region', { name: 'GitHub' });
  await expect(section).toContainText('Penautan dibatalkan di GitHub.');
  await expect(section).toContainText('Terhubung ke repositori GitHub');
  await section.getByRole('button', { name: 'Tautkan akun GitHub' }).click();
  await expect(page.getByText('Izin GitHub')).toBeVisible();
});

test('akun GitHub bisa diputuskan dari halaman Akun', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  await mockGithub(page, { login: 'rani-dev', connection: null });
  await page.goto('/account');

  const section = page.getByRole('region', { name: 'GitHub' });
  await expect(section).toContainText('rani-dev');
  await section.getByRole('button', { name: 'Putuskan' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Putuskan' }).click();
  await expect(section.getByRole('button', { name: 'Tautkan akun GitHub' })).toBeVisible();
});

test('koneksi yang dicabut dan kode ambigu dijelaskan kepada Owner', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, []);
  const state = { login: 'rani-dev', connection: null as unknown, isRevoked: true };
  await mockGithub(page, state);
  await page.goto(`${project}/settings`);
  const section = page.getByRole('region', { name: 'GitHub' });
  await expect(section).toContainText('akses Orbit di GitHub dicabut');
  await expect(section.getByRole('button', { name: 'Hubungkan' })).toBeVisible();

  const url = `https://github.com/${REPOSITORY.fullName}`;
  state.isRevoked = false;
  const connection = {
    access: 'granted',
    fullName: REPOSITORY.fullName,
    url,
    defaultBranch: 'main',
    lastSyncedAt: '2026-12-20T03:00:00.000Z',
    hasSyncFailed: true,
    isAutomationEnabled: false,
    needsReview: [{ type: 'pull_request', title: 'UJI-1 dan UJI-2', url: `${url}/pull/7` }],
  };
  state.connection = connection;
  await page.reload();
  await expect(section).toContainText('Perlu diperiksa');
  await expect(section).toContainText('Sinkronisasi terakhir gagal');
  await page.route('**/github/sync', (route) => {
    state.connection = { ...connection, needsReview: [], hasSyncFailed: false };
    return route.fulfill({ json: { connection: state.connection, isRevoked: false } });
  });
  await expect(section.getByRole('link', { name: 'UJI-1 dan UJI-2' })).toHaveAttribute(
    'href',
    `${url}/pull/7`,
  );

  await section.getByRole('button', { name: 'Sinkronkan ulang' }).click();
  await expect(section).not.toContainText('Perlu diperiksa');
  await expect(section).not.toContainText('Sinkronisasi terakhir gagal');
});

test('tab Development menampilkan aktivitas tanpa membuang isian Detail', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, [{ title: 'Tombol Bayar: klik ganda!' }]);
  const url = `https://github.com/${REPOSITORY.fullName}`;
  await page.goto(`${project}/board?issue=UJI-1`);
  const panel = page.getByRole('complementary', { name: 'Detail UJI-1' });
  const development = panel.getByRole('tab', { name: 'Development' });

  // Server tes tidak punya kredensial GitHub, jadi ini balasan API yang asli.
  await development.click();
  await expect(panel).toContainText('belum terhubung ke repositori');

  await page.route('**/issues/*/development', (route) =>
    route.fulfill({
      json: {
        connection: {
          access: 'granted',
          fullName: REPOSITORY.fullName,
          url,
          defaultBranch: 'main',
          needsReview: [],
          lastSyncedAt: '2026-12-20T03:00:00.000Z',
          hasSyncFailed: false,
          isAutomationEnabled: false,
        },
        isRevoked: false,
        activity: {
          branches: [],
          commits: [{ key: 'b82c3df000', title: 'Cegah klik ganda', url: `${url}/commit/b8` }],
          pullRequests: [
            {
              key: '128',
              title: 'UJI-1 Tombol bayar',
              url: `${url}/pull/128`,
              state: 'open',
              reviewState: 'changes_requested',
              reviewers: ['rani-dev'],
              checks: {
                state: 'failed',
                items: [
                  { key: '1', name: 'lint', url: null, state: 'passed' },
                  { key: '2', name: 'tes', url: `${url}/runs/2`, state: 'failed' },
                ],
              },
            },
          ],
          pendingQa: null,
        },
      },
    }),
  );
  await panel.getByRole('tab', { name: 'Detail' }).click();
  await panel.getByLabel('Judul').fill('Judul baru');
  await development.click();

  await expect(panel).toContainText('chore/UJI-1-tombol-bayar-klik-ganda');
  await expect(panel).toContainText('b82c3df');
  await expect(panel).toContainText('Perlu revisi');
  await expect(panel).toContainText('Terbuka');
  await expect(panel).toContainText('Checks gagal');
  await expect(panel).toContainText('tes (gagal)');
  await expect(panel).not.toContainText('lint');
  await expect(panel).toContainText('Diminta meninjau: rani-dev');
  await expect(panel.getByRole('link', { name: '#128 UJI-1 Tombol bayar' })).toHaveAttribute(
    'href',
    `${url}/pull/128`,
  );

  await panel.getByRole('tab', { name: 'Detail' }).click();
  await expect(panel.getByLabel('Judul')).toHaveValue('Judul baru');
});

test('Owner menyalakan otomatisasi, dan riwayat menyebut asal perpindahannya', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, [{ title: 'Tombol bayar' }]);
  const connection = {
    access: 'denied',
    reason: 'account_not_linked',
    isAutomationEnabled: false,
  };
  await mockGithub(page, { login: null, connection });
  await page.route('**/github/connection', (route) => {
    const { isAutomationEnabled } = route.request().postDataJSON();
    return route.fulfill({
      json: { connection: { ...connection, isAutomationEnabled }, isRevoked: false },
    });
  });
  await page.goto(`${project}/settings`);
  const section = page.getByRole('region', { name: /^Otomatisasi papan/ });
  await expect(section).toContainText('Otomatisasi papan: mati');
  await section.getByRole('button', { name: 'Nyalakan' }).click();
  await expect(section).toContainText('Otomatisasi papan: aktif');
  await section.getByRole('button', { name: 'Matikan' }).click();
  await expect(section).toContainText('Otomatisasi papan: mati');

  await page.route('**/issues/*/transitions', (route) =>
    route.fulfill({
      json: [
        {
          id: '0b7e7a52-6a5c-4a43-9f0c-0d5f5b1f2a11',
          fromStatus: 'in_progress',
          toStatus: 'review',
          source: 'github',
          reason: '',
          actor: { id: '0b7e7a52-6a5c-4a43-9f0c-0d5f5b1f2a12', name: 'Rani Dewi' },
          createdAt: '2026-12-20T03:00:00.000Z',
        },
      ],
    }),
  );
  await page.goto(`${project}/board?issue=UJI-1`);
  const panel = page.getByRole('complementary', { name: 'Detail UJI-1' });
  await expect(panel).toContainText('Diperbarui otomatis dari GitHub');
  await expect(panel).not.toContainText('Alasan:');
});
