import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { ENV } from './config/config.module.js';
import { parseEnv } from './config/env.js';
import type { Env } from './config/env.js';
import { loadEnvFile } from './config/load-env-file.js';
import { configureApp } from './configure-app.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);

  const env = app.get<Env>(ENV);
  if (env.NODE_ENV === 'development') {
    const config = new DocumentBuilder().setTitle('Orbit API').build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  }

  await app.listen(env.API_PORT);
}

const logger = new Logger('Bootstrap');
try {
  loadEnvFile();
  // Diperiksa sebelum NestJS dibuat agar pesan errornya singkat dan jelas.
  parseEnv(process.env);
  await bootstrap();
} catch (error) {
  logger.error(error instanceof Error ? error.message : 'API gagal dijalankan');
  process.exit(1);
}
