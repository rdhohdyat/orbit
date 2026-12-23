import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { getEmailedLink } from './mailpit.js';
import { expectHeading, signInAsDemo } from './page-helpers.js';

test('orang baru diundang, bergabung, lalu menjadi Owner', async ({ page, browser, request }) => {
  const workspaceName = `Tim ${randomUUID().slice(0, 8)}`;
  const guestEmail = `${randomUUID()}@contoh.id`;
  const guestContext = await browser.newContext();
  const guestPage = await guestContext.newPage();

  await test.step('Owner mengundang lewat email', async () => {
    await signInAsDemo(page, 'rani@orbit.test');
    await page.getByLabel('Nama workspace').fill(workspaceName);
    await page.getByRole('button', { name: 'Buat workspace' }).click();
    await expectHeading(page, 'Dashboard');
    await page.getByRole('link', { name: 'Anggota' }).click();
    await expectHeading(page, 'Anggota');

    await page.getByLabel('Email').fill(guestEmail);
    await page.getByRole('button', { name: 'Kirim undangan' }).click();
    await expect(page.getByText(`Undangan dikirim ke ${guestEmail}.`)).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveValue('');
  });

  await test.step('undangan menolak akun lain', async () => {
    const link = await getEmailedLink(request, guestEmail, 'Undangan bergabung di Orbit');
    const otherPage = await page.context().newPage();
    await otherPage.goto(link);
    await expect(otherPage.getByRole('button', { name: 'Ganti akun' })).toBeVisible();
    await expect(otherPage.getByRole('button', { name: 'Terima undangan' })).toHaveCount(0);
    await otherPage.close();
  });

  await test.step('penerima membuat akun dan kembali ke undangan', async () => {
    await guestPage.goto(await getEmailedLink(request, guestEmail, 'Undangan bergabung di Orbit'));
    await expectHeading(guestPage, `Bergabung ke ${workspaceName}`);
    await guestPage.getByRole('link', { name: 'Buat akun' }).click();
    await expectHeading(guestPage, 'Buat akun');
    await guestPage.getByLabel('Nama').fill('Tari');
    await guestPage.getByLabel('Email').fill(guestEmail);
    await guestPage.getByLabel('Password').fill('password-tari');
    await guestPage.getByRole('button', { name: 'Buat akun' }).click();
    await expectHeading(guestPage, 'Periksa email Anda');

    await guestPage.goto(await getEmailedLink(request, guestEmail, 'Verifikasi email Orbit'));
    await guestPage.getByRole('button', { name: 'Verifikasi email' }).click();
    await guestPage.getByRole('link', { name: 'Masuk ke Orbit' }).click();
    await expectHeading(guestPage, 'Masuk');
    await guestPage.getByLabel('Email').fill(guestEmail);
    await guestPage.getByLabel('Password').fill('password-tari');
    await guestPage.getByRole('button', { name: 'Masuk' }).click();

    await expectHeading(guestPage, `Bergabung ke ${workspaceName}`);
    await guestPage.getByRole('button', { name: 'Terima undangan' }).click();
    await expectHeading(guestPage, 'Dashboard');
  });

  await test.step('Owner memindahkan kepemilikan', async () => {
    await page.reload();
    const guest = page.getByRole('listitem').filter({ hasText: guestEmail });
    await expect(guest).toContainText('Member');
    await expect(page.getByText('Menunggu jawaban')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Keluar dari workspace' })).toHaveCount(0);

    const menuButton = page.getByRole('button', { name: 'Kelola Tari' });
    await menuButton.click();
    await page.getByRole('menuitem', { name: 'Keluarkan' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menuButton).toBeFocused();

    await menuButton.click();
    await page.getByRole('menuitem', { name: 'Jadikan Owner' }).click();
    await page.getByRole('button', { name: 'Pindahkan kepemilikan' }).click();
    await expect(guest).toContainText('Owner');
  });

  await test.step('Owner lama keluar', async () => {
    await page.getByRole('button', { name: 'Keluar dari workspace' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Keluar', exact: true }).click();
    await expectHeading(page, 'Workspace Anda');
    await expect(page.getByText(workspaceName)).toHaveCount(0);
  });

  await guestContext.close();
});
