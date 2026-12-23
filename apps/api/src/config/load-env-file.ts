import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Membaca .env di root repo saat pengembangan. Perintah dijalankan pnpm dari
 * apps/api, jadi root berada dua tingkat di atasnya. Di CI dan server, berkas
 * ini tidak ada dan nilainya datang dari environment.
 */
export function loadEnvFile(): void {
  const path = resolve(process.cwd(), '../../.env');
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}
