import { expect, test } from '@playwright/test';

test('halaman awal menampilkan status API dan database', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByText('API berjalan')).toBeVisible();
  await expect(page.getByText('Database terhubung')).toBeVisible();
});

test('halaman awal menjelaskan gangguan dan bisa diperiksa ulang', async ({ page }) => {
  await page.route('**/api/health', (route) =>
    route.fulfill({
      status: 503,
      json: { code: 'DATABASE_UNAVAILABLE', message: 'Database tidak dapat dihubungi.' },
    }),
  );
  await page.goto('/');
  await expect(page.getByText('Database tidak dapat dihubungi.')).toBeVisible();

  await page.unroute('**/api/health');
  await page.getByRole('button', { name: 'Periksa lagi' }).click();
  await expect(page.getByText('Database terhubung')).toBeVisible();
});
