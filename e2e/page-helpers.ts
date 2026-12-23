import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Menunggu halaman tujuan setelah tautan diklik. Tanpa ini, tes bisa mengisi
 * kolom dengan nama yang sama di halaman sebelumnya.
 */
export async function expectHeading(page: Page, name: string): Promise<void> {
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

/** Masuk dengan akun dari data demo (`pnpm db:seed`). */
export async function signInAsDemo(page: Page, email: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('orbit-demo');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expectHeading(page, 'Workspace Anda');
}
