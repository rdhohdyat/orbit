import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error('TEST_DATABASE_URL belum diisi. Salin .env.example menjadi .env.');
}

// Tes tidak pernah memanggil GitHub asli, walau kredensialnya ada di .env.
const NO_GITHUB = {
  GITHUB_CLIENT_ID: '',
  GITHUB_CLIENT_SECRET: '',
  GITHUB_PRIVATE_KEY: '',
  GITHUB_WEBHOOK_SECRET: '',
  TOKEN_ENCRYPTION_KEY: '',
};

// Memakai hasil build dan port yang sama dengan `pnpm dev`, jadi hentikan
// `pnpm dev` dulu sebelum menjalankan tes ini.
export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'pnpm db:migrate && pnpm db:seed && pnpm --filter @orbit/api start',
      url: 'http://localhost:4000/api/health',
      env: { DATABASE_URL: testDatabaseUrl, ...NO_GITHUB, API_PORT: '4000' },
    },
    { command: 'pnpm --filter @orbit/web start', url: 'http://localhost:3000' },
  ],
});
