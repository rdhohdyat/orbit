import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';

// Semua aplikasi memakai satu .env di root repo.
const envPath = resolve(process.cwd(), '../../.env');
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  // Browser hanya mengenal alamat web. Dengan begitu cookie sesi tetap satu
  // asal dan API tidak perlu mengizinkan CORS.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
};

export default nextConfig;
