import { Global, Inject, Logger, Module } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import * as schema from './schema/index.js';

/** Token untuk mengambil koneksi Drizzle: `@Inject(DATABASE) db: Database`. */
export const DATABASE = Symbol('DATABASE');
const POOL = Symbol('POOL');

export type Database = NodePgDatabase<typeof schema>;

/**
 * Database biasa atau transaksi yang sedang berjalan. Repository menerimanya
 * agar beberapa perubahan bisa berhasil atau dibatalkan bersama.
 */
export type DatabaseExecutor = Pick<Database, 'select' | 'insert' | 'update' | 'delete'>;

function createPool(env: Env): pg.Pool {
  const pool = new pg.Pool({
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: 3000,
  });

  // Jika PostgreSQL mati, koneksi yang menganggur mengirim event ini. Tanpa
  // penangan, Node.js akan menghentikan seluruh API.
  const logger = new Logger('Database');
  pool.on('error', () => logger.error('Koneksi database terputus'));
  return pool;
}

@Global()
@Module({
  providers: [
    { provide: POOL, inject: [ENV], useFactory: createPool },
    {
      provide: DATABASE,
      inject: [POOL],
      useFactory: (pool: pg.Pool): Database => drizzle(pool, { schema }),
    },
  ],
  exports: [DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly pool: pg.Pool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
