import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadEnvFile } from '../src/config/load-env-file.js';

/** Menyiapkan database tes satu kali sebelum semua tes berjalan. */
export default async function globalSetup(): Promise<void> {
  loadEnvFile();
  const url = getTestDatabaseUrl();

  const db = drizzle(url);
  try {
    await migrate(db, { migrationsFolder: './src/database/migrations' });
  } finally {
    await db.$client.end();
  }

  // Diwariskan ke proses tes, sehingga kode aplikasi memakai database tes.
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = url;
}

function getTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('TEST_DATABASE_URL belum diisi. Salin .env.example menjadi .env.');
  }
  // Pengaman agar tes tidak pernah mengubah data pengembangan.
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error('Nama database pada TEST_DATABASE_URL harus berakhiran _test.');
  }
  return url;
}
