import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { GITHUB_CONFIG } from './github-config.js';
import type { GithubConfig } from './github-config.js';
import { githubDisabledError } from './github-errors.js';
import { RepositoryConnectionsRepository } from './repository-connections.repository.js';
import { WebhookEventsRepository } from './webhook-events.repository.js';
import { readWebhook } from './webhook-payload.js';
import type { WebhookActivity } from './webhook-payload.js';
import { WebhookQueue } from './webhook-queue.js';
import { isValidSignature } from './webhook-signature.js';

export interface WebhookDelivery {
  id: string;
  event: string;
  signature: string;
  /** Byte asli yang dikirim GitHub, sebelum diurai. */
  body: Buffer;
}

/**
 * Hanya memeriksa, mencatat, dan mengantrekan. GitHub menunggu jawaban paling
 * lama 10 detik, jadi pekerjaan sebenarnya dilakukan WebhookProcessor.
 */
@Injectable()
export class WebhooksService {
  constructor(
    @Inject(GITHUB_CONFIG) private readonly config: GithubConfig | null,
    @Inject(DATABASE) private readonly db: Database,
    private readonly connectionsRepository: RepositoryConnectionsRepository,
    private readonly eventsRepository: WebhookEventsRepository,
    private readonly queue: WebhookQueue,
  ) {}

  async receive({ id, event, signature, body }: WebhookDelivery): Promise<void> {
    if (!this.config) {
      throw githubDisabledError();
    }
    if (!isValidSignature(body, signature, this.config.webhookSecret)) {
      throw new AppError(401, {
        code: 'INVALID_SIGNATURE',
        message: 'Tanda tangan webhook tidak cocok.',
      });
    }
    const activity = readWebhook(event, JSON.parse(body.toString('utf8')));
    if (!activity) {
      return;
    }

    // Event dan pekerjaannya tersimpan bersama atau tidak sama sekali.
    await this.db.transaction(async (tx) => {
      const { action, installationId, repositoryId } = activity;
      const target = await this.findTarget(activity, tx);
      const eventId = await this.eventsRepository.create(
        {
          deliveryId: id,
          event,
          action,
          installationId,
          repositoryId,
          connectionId: target?.connectionId,
          // Isi pesan dari repositori yang tidak terhubung tidak disimpan.
          payload: target ? activity.payload : null,
          status: target ? 'received' : 'ignored',
        },
        tx,
      );
      if (target && eventId) {
        await this.queue.send(eventId, tx);
      }
    });
  }

  /** Mengembalikan undefined jika pesan ini tidak menyangkut koneksi mana pun. */
  private async findTarget(
    { installationId, repositoryId, payload }: WebhookActivity,
    executor: DatabaseExecutor,
  ): Promise<{ connectionId?: string } | undefined> {
    if (!payload || installationId === null) {
      return undefined;
    }
    const connections = await this.connectionsRepository.listActiveByInstallation(
      installationId,
      executor,
    );
    if (payload.type === 'installation') {
      return connections.length > 0 ? {} : undefined;
    }
    const connection = connections.find((item) => item.repositoryId === repositoryId);
    return connection && { connectionId: connection.id };
  }
}
