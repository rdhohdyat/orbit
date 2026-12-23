import { expect, test } from '@playwright/test';
import { createProjectWithIssues } from './issue-fixtures.js';
import { expectHeading, signInAsDemo } from './page-helpers.js';

test('Member melihat progres proyeknya dan membuka tugasnya', async ({ page }) => {
  await signInAsDemo(page, 'budi@orbit.test');
  await page.getByRole('link', { name: 'Studio Pagi' }).click();
  await expectHeading(page, 'Dashboard');

  const progress = page.getByRole('region', { name: 'Progres proyek' });
  await expect(progress.getByRole('listitem')).toHaveCount(1);
  await expect(progress).toContainText('3 dari 10 selesai');
  await expect(progress).toContainText('30%');
  await expect(progress).toContainText('1 terlambat');

  await page.getByRole('link', { name: 'Issue saya' }).click();
  await expectHeading(page, 'Issue saya');
  const items = page.getByRole('main').getByRole('listitem');
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText('Terlambat');

  await page.getByRole('link', { name: 'Selesai', exact: true }).click();
  await expect(items.filter({ hasText: 'Pencarian produk' })).toBeVisible();
  await page.goBack();
  await items.first().click();
  await expect(page.getByRole('complementary', { name: 'Detail TOK-4' })).toBeVisible();
});

test('angka Issue saya di sidebar mengikuti perubahan di panel', async ({ page }) => {
  await signInAsDemo(page, 'rani@orbit.test');
  const project = await createProjectWithIssues(page, [{ title: 'Tugas baru' }]);
  await page.goto(`${project}/board`);
  const menu = page.getByRole('navigation', { name: 'Menu workspace' });
  await expect(menu.getByRole('link', { name: 'Issue saya', exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Tugas baru' }).click();
  const panel = page.getByRole('complementary', { name: 'Detail UJI-1' });
  await panel.getByLabel('Penanggung jawab').selectOption('Rani Dewi');
  await panel.getByRole('button', { name: /^Simpan/ }).click();
  await expect(menu.getByRole('link', { name: 'Issue saya 1 belum selesai' })).toBeVisible();
});
