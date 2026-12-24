import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createProjectWithIssues } from './issue-fixtures.js';
import { signInAsDemo } from './page-helpers.js';

const url = 'https://github.com/studio-pagi/toko-online';
const testedSha = 'b82c3df'.padEnd(40, '0');

/** Alamat API dari alamat halaman proyek. */
function getApiPath(project: string): string {
  return `/api${project.replace('/w/', '/workspaces/').replace('/p/', '/projects/')}`;
}

/**
 * Meniru satu issue yang PR-nya sudah digabung. Server tes tidak punya
 * kredensial GitHub, jadi keputusan QA diteruskan sebagai perpindahan biasa.
 * Aturannya diuji di apps/api/test/qa.spec.ts.
 */
async function mockAwaitingQa(page: Page, project: string) {
  let isAwaiting = true;
  const [issue] = await (await page.request.get(`${getApiPath(project)}/issues`)).json();
  await page.route('**/github/issues', (route) => {
    const signals = isAwaiting ? ['awaiting_qa'] : [];
    const pullRequest = { key: '128', state: 'merged', reviewState: null, checks: 'none' };
    return route.fulfill({ json: [{ issueId: issue.id, pullRequest, signals }] });
  });
  await page.route('**/issues/*/development', (route) =>
    route.fulfill({
      json: {
        connection: {
          access: 'granted',
          isAutomationEnabled: false,
          fullName: 'studio-pagi/toko-online',
          url,
          defaultBranch: 'main',
          needsReview: [],
          lastSyncedAt: null,
          hasSyncFailed: false,
        },
        isRevoked: false,
        activity: {
          branches: [],
          commits: [],
          pullRequests: [],
          pendingQa: isAwaiting ? { pullRequest: '128', testedSha } : null,
        },
      },
    }),
  );
  await page.route('**/issues/*/qa', async (route) => {
    const input = route.request().postDataJSON();
    expect(input.testedSha).toBe(testedSha);
    isAwaiting = false;
    const moved = await page.request.post(route.request().url().replace(/qa$/, 'move'), {
      data: {
        toStatus: input.result === 'passed' ? 'done' : 'in_progress',
        version: input.version,
        reason: input.reason,
      },
      headers: { Origin: new URL(page.url()).origin },
    });
    return route.fulfill({ json: await moved.json() });
  });
}

test('U-27: kartu Menunggu QA menjadi Done setelah penguji meluluskannya', async ({ page }) => {
  await signInAsDemo(page, 'sari@orbit.test');
  const project = await createProjectWithIssues(page, [{ title: 'Bayar', status: 'review' }]);
  await mockAwaitingQa(page, project);
  await page.goto(`${project}/board`);
  const review = page.getByRole('region', { name: 'Review' });
  await expect(review.getByRole('article')).toContainText('#128');
  await expect(review.getByRole('article')).toContainText('Menunggu QA');

  await review.getByRole('link', { name: 'Bayar' }).click();
  const panel = page.getByRole('complementary', { name: 'Detail UJI-1' });
  await panel.getByRole('tab', { name: 'Development' }).click();
  await expect(panel).toContainText('Uji versi b82c3df');
  await panel.getByRole('button', { name: 'Lulus QA' }).click();

  await expect(panel.getByRole('button', { name: 'Lulus QA' })).toBeHidden();
  const done = page.getByRole('region', { name: 'Done' });
  await expect(done.getByRole('article')).toContainText('Digabung');
});

test('penguji harus menulis alasan saat mengembalikan issue', async ({ page }) => {
  await signInAsDemo(page, 'sari@orbit.test');
  const project = await createProjectWithIssues(page, [{ title: 'Bayar', status: 'review' }]);
  await mockAwaitingQa(page, project);
  await page.goto(`${project}/board?issue=UJI-1`);
  const panel = page.getByRole('complementary', { name: 'Detail UJI-1' });
  await panel.getByRole('tab', { name: 'Development' }).click();
  await panel.getByRole('button', { name: 'Kembalikan' }).click();
  await panel.getByRole('button', { name: 'Kembalikan ke In Progress' }).click();
  await expect(panel).toContainText('Alasan wajib diisi.');

  await panel.getByLabel('Alasan dikembalikan').fill('Klik ganda masih terjadi');
  await panel.getByRole('button', { name: 'Kembalikan ke In Progress' }).click();
  await expect(page.getByRole('region', { name: 'In Progress' })).toContainText('Bayar');
  await panel.getByRole('tab', { name: 'Detail' }).click();
  await expect(panel).toContainText('Alasan: Klik ganda masih terjadi');
});

test('angka di spanduk sprint menyaring papan', async ({ page }) => {
  await signInAsDemo(page, 'sari@orbit.test');
  const project = await createProjectWithIssues(page, [
    { title: 'Perlu diuji', status: 'backlog' },
    { title: 'Masih ditinjau', status: 'backlog' },
    { title: 'Di luar sprint' },
  ]);
  const api = getApiPath(project);
  const issues = await (await page.request.get(`${api}/issues`)).json();
  const idOf = (title: string) =>
    issues.find((issue: { title: string }) => issue.title === title).id;
  const post = async (path: string, data?: object) => {
    const headers = { Origin: new URL(page.url()).origin };
    const response = await page.request.post(`${api}${path}`, { data, headers });
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };
  const sprint = await post('/sprints', {
    name: 'Rilis',
    startDate: '2026-12-01',
    endDate: '2026-12-14',
  });
  const issueIds = [idOf('Perlu diuji'), idOf('Masih ditinjau')];
  await post(`/sprints/${sprint.id}/issues`, { issueIds });
  await post(`/sprints/${sprint.id}/start`);

  const pullRequest = { key: '1', state: 'open', reviewState: null, checks: 'failed' };
  await page.route('**/github/issues', (route) =>
    route.fulfill({
      json: [
        { issueId: idOf('Perlu diuji'), pullRequest, signals: ['awaiting_qa'] },
        {
          issueId: idOf('Masih ditinjau'),
          pullRequest,
          signals: ['awaiting_review', 'checks_failed'],
        },
        { issueId: idOf('Di luar sprint'), pullRequest, signals: ['awaiting_review'] },
      ],
    }),
  );

  await page.goto(`${project}/board`);
  const signals = page.getByRole('navigation', { name: 'Saring menurut GitHub' });
  // Issue di luar sprint tidak ikut dihitung.
  await expect(signals.getByRole('link')).toHaveText([
    'Menunggu review1',
    'Perlu revisi0',
    'Checks gagal1',
    'Menunggu QA1',
  ]);
  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(3);
  await signals.getByRole('link', { name: 'Checks gagal' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Masih ditinjau');
  await signals.getByRole('link', { name: 'Checks gagal' }).click();
  await expect(cards).toHaveCount(2);
});
