import { expect, test } from '@playwright/test';
import { createProjectWithIssues } from './issue-fixtures.js';
import { openDemoProject, signInAsDemo } from './page-helpers.js';

test('sprint berjalan dari rencana sampai laporan', async ({ page }) => {
  await signInAsDemo(page, 'dimas@orbit.test');
  const project = await createProjectWithIssues(page, [
    { title: 'Halaman bayar', status: 'backlog' },
    { title: 'Kirim struk', status: 'backlog' },
    { title: 'Di luar sprint', status: 'backlog' },
  ]);
  const sprint = page.getByRole('region', { name: 'Rilis pertama' });

  await test.step('buat dan isi sprint', async () => {
    await page.goto(`${project}/sprint`);
    await page.getByRole('button', { name: 'Buat sprint' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nama sprint').fill('Rilis pertama');
    await dialog.getByLabel('Mulai').fill('2026-06-23');
    await dialog.getByLabel('Selesai').fill('2026-06-10');
    await dialog.getByRole('button', { name: 'Simpan sprint' }).click();
    await expect(dialog.getByLabel('Selesai')).toBeFocused();
    await dialog.getByLabel('Mulai').fill('2026-06-10');
    await dialog.getByLabel('Selesai').fill('2026-06-23');
    await dialog.getByRole('button', { name: 'Simpan sprint' }).click();

    await page.getByRole('button', { name: 'Tambah issue ke Rilis pertama' }).click();
    await page.getByLabel('Halaman bayar').check();
    await page.getByLabel('Kirim struk').check();
    await page.getByRole('button', { name: 'Tambahkan 2 issue' }).click();
    await expect(sprint.getByRole('listitem')).toHaveCount(2);
  });

  await test.step('issue terencana belum bisa dipindahkan', async () => {
    await page.getByRole('link', { name: 'Backlog', exact: true }).click();
    await page.getByRole('button', { name: 'Pindahkan UJI-1' }).click();
    await expect(page.getByRole('menuitem', { name: 'Menunggu Rilis pertama' })).toBeDisabled();
    await page.keyboard.press('Escape');
  });

  await test.step('mulai sprint', async () => {
    await page.getByRole('link', { name: 'Sprint', exact: true }).click();
    await page.getByRole('button', { name: 'Mulai Rilis pertama' }).click();
    await page.getByRole('button', { name: 'Mulai', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Sprint aktif' })).toContainText(
      '0 dari 2 selesai',
    );
  });

  await test.step('papan sprint hanya berisi issue sprint', async () => {
    await page.getByRole('link', { name: 'Board', exact: true }).click();
    const sprintLink = page.getByRole('link', { name: 'Sprint aktif' });
    await sprintLink.click();
    // Papan semua issue juga berisi dua kartu, jadi tunggu perpindahannya dulu.
    await expect(sprintLink).toHaveAttribute('aria-current', 'true');
    await expect(page.getByRole('article')).toHaveCount(2);

    await page.getByRole('button', { name: 'Tambah issue ke Todo' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Judul').fill('Perbaikan mendadak');
    await dialog.getByRole('button', { name: 'Buat issue' }).click();
    await expect(page.getByRole('article')).toHaveCount(3);

    for (const status of ['In Progress', 'Review', 'Done']) {
      await page.getByRole('button', { name: 'Pindahkan UJI-1' }).click();
      await page.getByRole('menuitem', { name: status }).click();
      await expect(page.getByRole('region', { name: status })).toContainText('Halaman bayar');
    }
    await expect(page.getByRole('region', { name: 'Sprint aktif' })).toContainText(
      '1 dari 3 selesai',
    );
  });

  await test.step('tutup sprint dan buka laporan', async () => {
    await page.getByRole('link', { name: 'Sprint', exact: true }).click();
    await page.getByRole('button', { name: 'Tutup Rilis pertama' }).click();
    await expect(page.getByRole('dialog')).toContainText(
      '2 issue belum selesai dan akan kembali ke Backlog.',
    );
    await page.getByRole('button', { name: 'Tutup', exact: true }).first().click();

    await expect(page.getByRole('heading', { level: 2, name: 'Rilis pertama' })).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: 'Halaman bayar' })).toContainText('Done');
    await expect(page.getByRole('row').filter({ hasText: 'Perbaikan mendadak' })).toContainText(
      'Tambahan',
    );
    await expect(page.getByRole('region', { name: 'Sprint aktif' })).toHaveCount(0);

    await page.getByRole('link', { name: 'Backlog', exact: true }).click();
    await expect(page.getByRole('row').filter({ hasText: 'Kirim struk' })).toContainText('Backlog');
  });
});

test('Member melihat sprint tanpa tombol pengelola', async ({ page }) => {
  await signInAsDemo(page, 'budi@orbit.test');
  await page.getByRole('link', { name: 'Studio Pagi' }).click();
  await openDemoProject(page, 'Toko Online');
  await expect(page.getByRole('region', { name: 'Sprint aktif' })).toContainText('Checkout stabil');

  await page.getByRole('link', { name: 'Sprint aktif' }).click();
  await expect(page.getByRole('button', { name: 'Tambah issue ke Todo' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Sprint', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Checkout stabil' })).toBeVisible();
  for (const name of [/^Buat sprint/, /^Tutup/, /^Mulai/, /^Tambah issue/]) {
    await expect(page.getByRole('button', { name })).toHaveCount(0);
  }
});
