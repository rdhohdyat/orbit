import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { PgBoss, fromDrizzle } from 'pg-boss';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import type { Database } from '../../database/database.module.js';

const QUEUE = 'github-webhooks';

interface WebhookJob {
  eventId: string;
}

/**
 * Antrean pekerjaan di PostgreSQL. pg-boss membuat dan memperbarui tabelnya
 * sendiri di schema `pgboss`, terpisah dari migrasi Drizzle.
 */
@Injectable()
export class WebhookQueue implements OnModuleDestroy {
  private readonly logger = new Logger(WebhookQueue.name);
  private boss?: PgBoss;

  constructor(@Inject(ENV) private readonly env: Env) {}

  async start(process: (eventId: string) => Promise<void>): Promise<void> {
    this.boss = new PgBoss({ connectionString: this.env.DATABASE_URL, max: 3, schedule: false });
    // Tanpa penangan, event error akan menghentikan seluruh API.
    this.boss.on('error', () => this.logger.error('Antrean kehilangan koneksi database'));
    await this.boss.start();

    // Percobaan ulang diatur WebhookProcessor. Yang ini hanya jaring pengaman
    // jika proses mati atau database terputus di tengah pekerjaan.
    await this.boss.createQueue(QUEUE, { retryLimit: 5, retryDelay: 30, retryBackoff: true });
    await this.boss.work<WebhookJob>(QUEUE, { pollingIntervalSeconds: 1 }, async ([job]) => {
      if (job) {
        await process(job.data.eventId);
      }
    });
  }

  /** Pekerjaan ikut dibatalkan jika transaksinya gagal. */
  async send(
    eventId: string,
    transaction: Pick<Database, 'execute'>,
    delaySeconds = 0,
  ): Promise<void> {
    if (!this.boss) {
      throw new Error('Antrean webhook belum berjalan');
    }
    const job: WebhookJob = { eventId };
    await this.boss.send(QUEUE, job, {
      db: fromDrizzle(transaction, sql),
      startAfter: delaySeconds,
    });
  }

  /** Menunggu pekerjaan yang sedang berjalan sebelum API berhenti. */
  async onModuleDestroy(): Promise<void> {
    await this.boss?.stop({ graceful: true, timeout: 10_000 });
  }
}
