import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { getEmailedLink } from './mailpit.js';

/**
 * Menunggu halaman tujuan setelah tautan diklik. Tanpa ini, tes bisa mengisi
 * kolom dengan nama yang sama di halaman sebelumnya.
 */
async function expectHeading(page: Page, name: string): Promise<void> {
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

test('pengguna bisa mendaftar, masuk, reset password, dan keluar', async ({ page, request }) => {
  const email = `${randomUUID()}@contoh.id`;

  await test.step('daftar dan verifikasi email', async () => {
    await page.goto('/register');
    await page.getByLabel('Nama').fill('Budi');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('password-lama');
    await page.getByRole('button', { name: 'Buat akun' }).click();
    await expectHeading(page, 'Periksa email Anda');

    await page.goto(await getEmailedLink(request, email, 'Verifikasi email Orbit'));
    await page.getByRole('button', { name: 'Verifikasi email' }).click();
    await expect(page.getByText('Email Anda sudah terverifikasi.')).toBeVisible();
  });

  await test.step('masuk', async () => {
    await page.getByRole('link', { name: 'Masuk ke Orbit' }).click();
    await expectHeading(page, 'Masuk');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('password-lama');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expectHeading(page, 'Akun');
    await expect(page.getByLabel('Nama')).toHaveValue('Budi');
  });

  await test.step('keluar', async () => {
    await page.getByRole('button', { name: 'Keluar' }).click();
    await expectHeading(page, 'Masuk');
    await page.goto('/');
    await expect(page).toHaveURL('/login');
  });

  await test.step('reset password dan masuk lagi', async () => {
    await page.getByRole('link', { name: 'Lupa password?' }).click();
    await expectHeading(page, 'Lupa password');
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Kirim tautan' }).click();
    await expect(page.getByText('tautannya sudah dikirim')).toBeVisible();

    await page.goto(await getEmailedLink(request, email, 'Reset password Orbit'));
    await page.getByLabel('Password baru').fill('password-baru');
    await page.getByRole('button', { name: 'Simpan password' }).click();
    await page.getByRole('link', { name: 'Masuk dengan password baru' }).click();
    await expectHeading(page, 'Masuk');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('password-baru');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expectHeading(page, 'Akun');
  });
});

test('form menjelaskan isian yang salah dan memindahkan fokus', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Nama').fill('Budi');
  await page.getByLabel('Email').fill('bukan-email');
  await page.getByLabel('Password').fill('pendek');
  await page.getByRole('button', { name: 'Buat akun' }).click();

  await expect(page.getByLabel('Email')).toBeFocused();
  await expect(page.getByLabel('Email')).toHaveAccessibleDescription(/Tulis email yang valid/);
  await expect(page.getByText('Password minimal 8 karakter.')).toBeVisible();
});
