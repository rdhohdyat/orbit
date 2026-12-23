import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { createProjectWithIssues } from './issue-fixtures.js';
import { expectHeading, signInAsDemo } from './page-helpers.js';

function column(page: Page, name: string): Locator {
  return page.getByRole('region', { name });
}

function card(page: Page, title: string): Locator {
  return page.getByRole('article').filter({ hasText: title });
}

test('issue dibuat di Backlog lalu dipindahkan sampai Done', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, []);
  await page.goto(`${project}/backlog`);

  await page.getByRole('button', { name: 'Buat issue' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Judul').fill('Halaman masuk');
  await dialog.getByLabel('Label').fill('Frontend, UI');
  await dialog.getByRole('button', { name: 'Buat issue' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: 'UJI-1' })).toContainText('Backlog');

  await page.getByRole('button', { name: 'Pindahkan UJI-1' }).click();
  await page.getByRole('menuitem', { name: 'Todo' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'UJI-1' })).toContainText('Todo');

  await page.getByRole('link', { name: 'Board', exact: true }).click();
  await expect(column(page, 'Todo')).toContainText('Halaman masuk');
  for (const status of ['In Progress', 'Review', 'Done']) {
    await page.getByRole('button', { name: 'Pindahkan UJI-1' }).click();
    await page.getByRole('menuitem', { name: status }).click();
    await expect(column(page, status)).toContainText('Halaman masuk');
  }
  await page.reload();
  await expect(column(page, 'Done')).toContainText('Halaman masuk');
});

test('pindah halaman saat kartu masih disimpan tidak membuat perpindahan berikutnya gagal', async ({
  page,
}) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, [{ title: 'Kartu', status: 'backlog' }]);
  await page.goto(`${project}/backlog`);
  await expect(page.getByRole('row').filter({ hasText: 'UJI-1' })).toBeVisible();

  // Daftar issue ikut diperlambat, agar Board menampilkan data sementara dulu.
  await page.route(/\/move$|\/issues\?/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await page.getByRole('button', { name: 'Pindahkan UJI-1' }).click();
  await page.getByRole('menuitem', { name: 'Todo' }).click();
  await page.getByRole('link', { name: 'Board', exact: true }).click();
  await expect(column(page, 'Todo')).toContainText('Kartu');

  await page.getByRole('button', { name: 'Pindahkan UJI-1' }).click();
  await page.getByRole('menuitem', { name: 'In Progress' }).click();
  await expect(page.getByRole('button', { name: 'Pindahkan UJI-1' })).toBeEnabled();
  await expect(column(page, 'In Progress')).toContainText('Kartu');
  await expect(page.getByRole('alert').filter({ hasText: 'diubah orang lain' })).toHaveCount(0);
});

test('U-08: kartu yang digeser di antara dua kartu tetap di tempatnya', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, [
    { title: 'Kartu atas', status: 'review' },
    { title: 'Kartu bawah', status: 'review' },
    { title: 'Kartu digeser', status: 'in_progress' },
    { title: 'Kartu todo', status: 'todo' },
  ]);
  await page.goto(`${project}/board`);

  // Titik jatuh sedikit di atas kartu bawah berarti di antara kedua kartu.
  await card(page, 'Kartu digeser').dragTo(card(page, 'Kartu bawah'), {
    targetPosition: { x: 60, y: 5 },
  });
  const order = ['Kartu atas', 'Kartu digeser', 'Kartu bawah'];
  await expect(column(page, 'Review').getByRole('article')).toContainText(order);
  await page.reload();
  await expect(column(page, 'Review').getByRole('article')).toContainText(order);

  // Todo tidak boleh langsung ke Done.
  await card(page, 'Kartu todo').dragTo(column(page, 'Done'));
  await expect(column(page, 'Todo')).toContainText('Kartu todo');
  await expect(column(page, 'Done')).not.toContainText('Kartu todo');
});

test('U-21: kartu dipindahkan hanya dengan keyboard', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, [
    { title: 'Kartu keyboard', status: 'in_progress' },
  ]);
  await page.goto(`${project}/board`);

  await page.getByRole('button', { name: 'Pindahkan UJI-1' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem', { name: 'Review' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(column(page, 'Review')).toContainText('Kartu keyboard');
  await expect(card(page, 'Kartu keyboard').getByRole('link')).toBeFocused();
  await page.reload();
  await expect(column(page, 'Review')).toContainText('Kartu keyboard');

  await test.step('mengembalikan kartu memerlukan alasan', async () => {
    await page.getByRole('button', { name: 'Pindahkan UJI-1' }).click();
    await page.getByRole('menuitem', { name: 'In Progress' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Kembalikan' }).click();
    await expect(dialog.getByText('Alasan wajib diisi.')).toBeVisible();
    await dialog.getByLabel('Alasan').fill('Masih gagal di ponsel');
    await dialog.getByRole('button', { name: 'Kembalikan' }).click();
    await expect(column(page, 'In Progress')).toContainText('Kartu keyboard');

    await card(page, 'Kartu keyboard').getByRole('link').click();
    await expect(page.getByText('Alasan: Masih gagal di ponsel')).toBeVisible();
  });
});

test('kartu kembali ke tempat semula jika perpindahan ditolak', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, [{ title: 'Kartu gagal' }]);
  await page.goto(`${project}/board`);
  await page.route('**/move', (route) =>
    route.fulfill({
      status: 409,
      json: { code: 'ISSUE_VERSION_CONFLICT', message: 'Issue ini sudah diubah orang lain.' },
    }),
  );

  await page.getByRole('button', { name: 'Pindahkan UJI-1' }).click();
  await page.getByRole('menuitem', { name: 'In Progress' }).click();
  await expect(page.getByText('Issue ini sudah diubah orang lain.')).toBeVisible();
  await expect(column(page, 'Todo')).toContainText('Kartu gagal');
});

test('U-19: Esc menutup panel tanpa mengubah filter dan fokus', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(
    page,
    Array.from({ length: 25 }, (_, index) => ({
      title: `Pekerjaan ${index + 1}`,
      status: 'backlog' as const,
    })),
  );
  await page.goto(`${project}/backlog?status=backlog`);

  const row = page.getByRole('link', { name: 'Pekerjaan 25' });
  await row.scrollIntoViewIfNeeded();
  const scrollBefore = await page.evaluate(() => window.scrollY);
  expect(scrollBefore).toBeGreaterThan(0);
  await row.click();
  const panel = page.getByRole('complementary', { name: 'Detail UJI-25' });
  await expect(panel.getByLabel('Judul')).toHaveValue('Pekerjaan 25');

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(row).toBeFocused();
  await expect(page.getByLabel('Status', { exact: true })).toHaveValue('backlog');
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
});

test('U-20: ganti workspace menutup panel dan mengosongkan pencarian', async ({ page }) => {
  await signInAsDemo(page, 'budi@orbit.test');
  await page.getByRole('link', { name: 'Studio Pagi' }).click();
  await page.getByRole('link', { name: 'Toko Online' }).first().click();

  await expect(column(page, 'Review')).toContainText('Integrasi API ongkos kirim');
  await page.keyboard.press('Control+k');
  await page.getByLabel('Kode atau judul issue').fill('ongkos');
  await page
    .getByRole('link', { name: /Integrasi API ongkos kirim/ })
    .last()
    .click();
  const panel = page.getByRole('complementary', { name: 'Detail TOK-3' });
  await expect(panel).toBeVisible();

  await page.getByRole('button', { name: /Ganti workspace/ }).click();
  await page.getByRole('menuitem', { name: 'Kopi Senja' }).click();
  await expectHeading(page, 'Proyek');
  await expect(panel).toBeHidden();
  expect(new URL(page.url()).search).toBe('');

  await page.keyboard.press('Control+k');
  await expect(page.getByLabel('Kode atau judul issue')).toHaveValue('');
  await page.getByLabel('Kode atau judul issue').fill('ongkos');
  await expect(page.getByText('Tidak ada issue yang cocok.')).toBeVisible();
});

test('perubahan di panel tidak menimpa pekerjaan orang lain', async ({ page, browser }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, [{ title: 'Judul awal' }]);
  const url = `${project}/board?issue=UJI-1`;
  await page.goto(url);
  await page.getByLabel('Deskripsi').fill('Catatan saya');

  const other = await browser.newPage();
  await signInAsDemo(other, 'rani@orbit.test');
  await other.goto(url);
  await other.getByLabel('Judul').fill('Judul dari tab lain');
  await other.getByRole('button', { name: 'Simpan issue' }).click();
  await expect(other.getByText('Tersimpan')).toBeVisible();
  await other.close();

  await page.getByRole('button', { name: 'Simpan issue' }).click();
  await expect(page.getByText('Issue ini sudah diubah orang lain.')).toBeVisible();
  await expect(page.getByLabel('Deskripsi')).toHaveValue('Catatan saya');

  // Menutup panel saat ada tulisan yang belum disimpan perlu persetujuan.
  page.once('dialog', (dialog) => void dialog.dismiss());
  await page.getByRole('link', { name: 'Tutup detail' }).click();
  await expect(page.getByLabel('Deskripsi')).toHaveValue('Catatan saya');

  await page.getByRole('button', { name: 'Muat versi terbaru' }).click();
  await expect(page.getByLabel('Judul')).toHaveValue('Judul dari tab lain');
  await expect(page.getByLabel('Deskripsi')).toHaveValue('');
});
