import { expect } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

/**
 * Menunggu halaman tujuan setelah tautan diklik. Tanpa ini, tes bisa mengisi
 * kolom dengan nama yang sama di halaman sebelumnya.
 */
export async function expectHeading(page: Page, name: string): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
}

type Cookies = Awaited<ReturnType<BrowserContext['cookies']>>;
const demoSessions = new Map<string, Cookies>();

/**
 * Masuk dengan akun dari data demo (`pnpm db:seed`). Sesinya dipakai ulang,
 * karena API membatasi percobaan masuk untuk setiap email.
 */
export async function signInAsDemo(page: Page, email: string): Promise<void> {
  const cookies = demoSessions.get(email);
  if (cookies) {
    await page.context().addCookies(cookies);
    await page.goto('/');
  } else {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('orbit-demo');
    await page.getByRole('button', { name: 'Masuk' }).click();
  }
  await expectHeading(page, 'Workspace Anda');
  demoSessions.set(email, await page.context().cookies());
}

/** Membuka proyek lewat sidebar, karena namanya juga muncul di isi halaman. */
export async function openDemoProject(page: Page, name: string): Promise<void> {
  await page
    .getByRole('navigation', { name: 'Menu workspace' })
    .getByRole('link', { name })
    .click();
}
