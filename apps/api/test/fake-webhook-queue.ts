import type { WebhookQueue } from '../src/modules/github/webhook-queue.js';

/** Antrean di memori. Pekerjaan baru berjalan saat tes memanggil `runNext`. */
export class FakeWebhookQueue implements Pick<WebhookQueue, keyof WebhookQueue> {
  readonly jobs: { eventId: string; delaySeconds: number }[] = [];
  private process?: (eventId: string) => Promise<void>;

  async start(process: (eventId: string) => Promise<void>): Promise<void> {
    this.process = process;
  }

  async send(eventId: string, _transaction: unknown, delaySeconds = 0): Promise<void> {
    this.jobs.push({ eventId, delaySeconds });
  }

  async runNext(): Promise<void> {
    const job = this.jobs.shift();
    if (!job || !this.process) {
      throw new Error('Tidak ada pekerjaan di antrean');
    }
    await this.process(job.eventId);
  }

  async onModuleDestroy(): Promise<void> {}
}
