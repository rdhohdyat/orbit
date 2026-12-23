import { defineConfig } from 'drizzle-kit';
import { loadEnvFile } from './src/config/load-env-file.js';

loadEnvFile();

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('DATABASE_URL belum diisi. Salin .env.example menjadi .env.');
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema/index.ts',
  out: './src/database/migrations',
  dbCredentials: { url },
});
