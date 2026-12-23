import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { ApiExceptionFilter } from './common/api-exception.filter.js';

/** Pengaturan yang sama untuk aplikasi asli dan aplikasi di dalam tes. */
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix('api');
  // Permintaan datang lewat server Next.js di komputer yang sama. Pengaturan
  // ini membuat request.ip berisi alamat pengguna, bukan alamat Next.js.
  app.set('trust proxy', 'loopback');
  // Tanda tangan webhook dihitung dari byte asli, jadi isinya tidak diurai dulu.
  // GitHub mengirim paling banyak 25 MB.
  app.useBodyParser('raw', {
    limit: '25mb',
    type: (request) => request.url === '/api/webhooks/github',
  });
  app.use(cookieParser());
  app.useGlobalFilters(new ApiExceptionFilter());
  // Menutup koneksi database dengan rapi saat proses dihentikan.
  app.enableShutdownHooks();
}
