import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { expectHeading, signInAsDemo } from './page-helpers.js';

test('Owner membuat workspace dan proyek, lalu mengarsipkannya', async ({ page }) => {
  const workspaceName = `Tim ${randomUUID().slice(0, 8)}`;
  await signInAsDemo(page, 'sari@orbit.test');

  await test.step('buat workspace', async () => {
    await page.getByLabel('Nama workspace').fill(workspaceName);
    await page.getByRole('button', { name: 'Buat workspace' }).click();
    await expectHeading(page, 'Dashboard');
    await expect(page.getByText('Belum ada proyek.')).toBeVisible();
  });

  await test.step('buat proyek', async () => {
    await page.getByRole('button', { name: 'Buat proyek' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nama proyek').fill('Situs Baru');
    await dialog.getByLabel('Kunci').fill('1');
    await dialog.getByRole('button', { name: 'Buat proyek' }).click();
    await expect(dialog.getByLabel('Kunci')).toBeFocused();

    await dialog.getByLabel('Kunci').fill('web');
    await dialog.getByRole('button', { name: 'Buat proyek' }).click();
    await expectHeading(page, 'Situs Baru');
  });

  await test.step('ubah proyek', async () => {
    await page.getByRole('link', { name: 'Pengaturan' }).last().click();
    await page.getByLabel('Tenggat').fill('2026-12-31');
    await page.getByRole('button', { name: 'Simpan proyek' }).click();
    await expect(page.getByText('Proyek sudah disimpan.')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Tenggat')).toHaveValue('2026-12-31');
  });

  await test.step('arsipkan proyek', async () => {
    await page.getByRole('button', { name: 'Arsipkan proyek' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Arsipkan' }).click();
    await expect(page.getByText('sudah diarsipkan dan hanya bisa dibaca')).toBeVisible();
    await expect(page.getByLabel('Tenggat')).toBeHidden();

    await page.getByRole('link', { name: 'Semua proyek' }).first().click();
    await expectHeading(page, 'Proyek');
    await expect(page.getByText('Belum ada proyek.')).toBeVisible();
    await page.getByLabel('Status proyek').selectOption('Diarsipkan');
    await expect(page.getByRole('listitem').filter({ hasText: 'WEB' })).toBeVisible();
  });
});

test('Member hanya melihat proyeknya dan menunya mengikuti peran', async ({ page }) => {
  await signInAsDemo(page, 'budi@orbit.test');
  const menu = page.getByRole('navigation', { name: 'Menu workspace' });

  await page.getByRole('link', { name: 'Studio Pagi' }).click();
  await expect(menu.getByRole('link', { name: 'Toko Online' })).toBeVisible();
  await expect(page.getByText('Aplikasi Kasir')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Buat proyek' })).toHaveCount(0);
  await expect(menu.getByRole('link', { name: 'Pengaturan' })).toHaveCount(0);

  // Di workspace lain, Budi adalah Owner.
  await page.getByRole('button', { name: /Ganti workspace/ }).click();
  await page.getByRole('menuitem', { name: 'Kopi Senja' }).click();
  await expect(menu.getByRole('link', { name: 'Menu Digital' })).toBeVisible();
  await expect(page.getByText('Toko Online')).toHaveCount(0);
  await expect(menu.getByRole('link', { name: 'Pengaturan' })).toBeVisible();
});

test('workspace yang tidak bisa diakses menampilkan jalan kembali', async ({ page }) => {
  await signInAsDemo(page, 'sari@orbit.test');
  await page.goto(`/w/${randomUUID()}`);

  await expect(page.getByText('Workspace tidak ditemukan.')).toBeVisible();
  await page.getByRole('link', { name: 'Ke daftar workspace' }).click();
  await expectHeading(page, 'Workspace Anda');
});
