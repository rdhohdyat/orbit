import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { ApiExceptionFilter } from './common/api-exception.filter.js';

/** Pengaturan yang sama untuk aplikasi asli dan aplikasi di dalam tes. */
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix('api');
  // Permintaan datang lewat server Next.js di komputer yang sama. Pengaturan
  // ini membuat request.ip berisi alamat pengguna, bukan alamat Next.js.
  app.set('trust proxy', 'loopback');
  app.use(cookieParser());
  app.useGlobalFilters(new ApiExceptionFilter());
  // Menutup koneksi database dengan rapi saat proses dihentikan.
  app.enableShutdownHooks();
}
