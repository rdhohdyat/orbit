import type { INestApplication } from '@nestjs/common';
import { ApiExceptionFilter } from './common/api-exception.filter.js';

/** Pengaturan yang sama untuk aplikasi asli dan aplikasi di dalam tes. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new ApiExceptionFilter());
  // Menutup koneksi database dengan rapi saat proses dihentikan.
  app.enableShutdownHooks();
}
