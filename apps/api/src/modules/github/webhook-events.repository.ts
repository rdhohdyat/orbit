import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { GithubReviewItem } from '@orbit/contracts';
import { and, desc, eq, sql } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { webhookEvents } from '../../database/schema/index.js';

export type WebhookEvent = typeof webhookEvents.$inferSelect;

/** Cukup banyak untuk ditindaklanjuti tanpa memenuhi halaman pengaturan. */
const MAX_REVIEW_ITEMS = 5;

@Injectable()
export class WebhookEventsRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /** Mengembalikan undefined jika pengiriman yang sama sudah pernah dicatat. */
  async create(
    data: typeof webhookEvents.$inferInsert,
    executor: DatabaseExecutor,
  ): Promise<string | undefined> {
    const [created] = await executor
      .insert(webhookEvents)
      .values(data)
      .onConflictDoNothing({ target: webhookEvents.deliveryId })
      .returning({ id: webhookEvents.id });
    return created?.id;
  }

  /** Hanya event yang belum selesai, jadi pekerjaan ganda tidak berpengaruh. */
  async findUnprocessed(id: string): Promise<WebhookEvent | undefined> {
    const [event] = await this.db
      .select()
      .from(webhookEvents)
      .where(and(eq(webhookEvents.id, id), eq(webhookEvents.status, 'received')));
    return event;
  }

  async finish(
    id: string,
    result: { status: 'processed' | 'ignored' } | { reviewItems: GithubReviewItem[] },
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .update(webhookEvents)
      .set({
        ...('status' in result ? result : { ...result, status: 'needs_review' as const }),
        payload: null,
        processedAt: new Date(),
      })
      .where(eq(webhookEvents.id, id));
  }

  async recordFailure(
    id: string,
    failure: Pick<WebhookEvent, 'attempts' | 'status'>,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor.update(webhookEvents).set(failure).where(eq(webhookEvents.id, id));
  }

  /**
   * Mengembalikan event yang gagal ke antrean dan memberikan ID-nya. Ditandai
   * agar tidak memindahkan kartu, karena kejadiannya sudah lama lewat.
   */
  async reopenFailed(connectionId: string, executor: DatabaseExecutor): Promise<string[]> {
    const reopened = await executor
      .update(webhookEvents)
      .set({
        status: 'received',
        attempts: 0,
        payload: sql`${webhookEvents.payload} || '{"isReplayed": true}'::jsonb`,
      })
      .where(and(eq(webhookEvents.connectionId, connectionId), eq(webhookEvents.status, 'failed')))
      .returning({ id: webhookEvents.id });
    return reopened.map((event) => event.id);
  }

  /** Mencatat aktivitas ambigu yang ditemukan sinkron ulang, bukan webhook. */
  async createReviews(
    connectionId: string,
    items: GithubReviewItem[],
    executor: DatabaseExecutor,
  ): Promise<void> {
    if (items.length === 0) {
      return;
    }
    await executor.insert(webhookEvents).values(
      items.map((item) => ({
        deliveryId: `sync-${randomUUID()}`,
        event: 'sync',
        connectionId,
        reviewItems: [item],
        status: 'needs_review' as const,
        processedAt: new Date(),
      })),
    );
  }

  async listReviewItems(connectionId: string): Promise<GithubReviewItem[]> {
    const events = await this.db
      .select({ reviewItems: webhookEvents.reviewItems })
      .from(webhookEvents)
      .where(needsReviewIn(connectionId))
      .orderBy(desc(webhookEvents.receivedAt))
      .limit(MAX_REVIEW_ITEMS);
    // Branch yang sama muncul lagi di setiap push.
    const byUrl = new Map(
      events.flatMap((event) => event.reviewItems).map((item) => [item.url, item]),
    );
    return [...byUrl.values()].slice(0, MAX_REVIEW_ITEMS);
  }

  /** Keputusan terbaru tentang suatu PR menggantikan yang lama. */
  async resolveReview(
    connectionId: string,
    url: string,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await executor
      .update(webhookEvents)
      .set({ status: 'processed' })
      .where(
        and(
          needsReviewIn(connectionId),
          sql`${webhookEvents.reviewItems} @> ${JSON.stringify([{ url }])}::jsonb`,
        ),
      );
  }
}

function needsReviewIn(connectionId: string) {
  return and(
    eq(webhookEvents.connectionId, connectionId),
    eq(webhookEvents.status, 'needs_review'),
  );
}
