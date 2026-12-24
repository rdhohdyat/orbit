import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OnApplicationBootstrap } from '@nestjs/common';
import type { GithubReviewItem } from '@orbit/contracts';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { DevelopmentLinksRepository } from './development-links.repository.js';
import { DevelopmentLinksService } from './development-links.service.js';
import { GithubAppClient } from './github-app.client.js';
import type { GithubPullRequest } from './github-app.client.js';
import { GITHUB_CONFIG } from './github-config.js';
import type { GithubConfig } from './github-config.js';
import { GithubUnavailableError } from './github-http.js';
import { KanbanAutomationService } from './kanban-automation.service.js';
import { RepositoryConnectionsRepository } from './repository-connections.repository.js';
import type { LockedConnection } from './repository-connections.repository.js';
import { WebhookEventsRepository } from './webhook-events.repository.js';
import type { WebhookEvent } from './webhook-events.repository.js';
import type { ActivityPayload, WebhookPayload } from './webhook-payload.js';
import { WebhookQueue } from './webhook-queue.js';

const MAX_RETRIES = 5;
const FIRST_DELAY_SECONDS = 30;

type LinkActivity = (
  connection: LockedConnection,
  executor: DatabaseExecutor,
) => Promise<GithubReviewItem[]>;

/** Mengerjakan webhook yang sudah diantrekan WebhooksService. */
@Injectable()
export class WebhookProcessor implements OnApplicationBootstrap {
  private readonly logger = new Logger(WebhookProcessor.name);

  constructor(
    @Inject(GITHUB_CONFIG) private readonly config: GithubConfig | null,
    @Inject(DATABASE) private readonly db: Database,
    private readonly queue: WebhookQueue,
    private readonly eventsRepository: WebhookEventsRepository,
    private readonly connectionsRepository: RepositoryConnectionsRepository,
    private readonly linksRepository: DevelopmentLinksRepository,
    private readonly linksService: DevelopmentLinksService,
    private readonly automationService: KanbanAutomationService,
    private readonly appClient: GithubAppClient,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config) {
      await this.queue.start((eventId) => this.process(eventId));
    }
  }

  async process(eventId: string): Promise<void> {
    const event = await this.eventsRepository.findUnprocessed(eventId);
    if (!event?.payload) {
      return;
    }
    try {
      await this.handle(event, event.payload);
    } catch (error) {
      await this.retryLater(event, error);
    }
  }

  private async handle(event: WebhookEvent, payload: WebhookPayload): Promise<void> {
    switch (payload.type) {
      case 'push':
        return this.link(event, payload, (connection, tx) =>
          this.linksService.linkPush(connection, payload, event.receivedAt, tx),
        );
      case 'pull_request':
      case 'pull_request_review':
        return this.refreshPullRequests(event, payload, () => [payload.number]);
      case 'check_run':
        // Hasil untuk commit lama tidak menemukan PR, jadi diabaikan. Jika PR-nya
        // belum dikenal, checks ikut terbaca saat pesan tentang PR itu tiba.
        return this.refreshPullRequests(event, payload, (connectionId) =>
          this.linksRepository.listActiveNumbers(connectionId, payload.headSha),
        );
      case 'installation':
        return this.handleInstallation(event);
    }
  }

  /**
   * Webhook bisa datang terlambat atau tertukar urutannya. Karena itu isinya
   * hanya dianggap pemberitahuan, dan kondisi terbaru selalu diambil dari API.
   */
  private async refreshPullRequests(
    event: WebhookEvent,
    payload: ActivityPayload,
    findNumbers: (connectionId: string) => number[] | Promise<number[]>,
  ): Promise<void> {
    const connection =
      event.connectionId && (await this.connectionsRepository.findActiveById(event.connectionId));
    const pullRequests: GithubPullRequest[] = [];
    for (const number of connection ? await findNumbers(connection.id) : []) {
      const pullRequest = connection && (await this.appClient.findPullRequest(connection, number));
      if (pullRequest) {
        pullRequests.push(pullRequest);
      }
    }
    if (pullRequests.length === 0) {
      return this.eventsRepository.finish(event.id, { status: 'ignored' }, this.db);
    }

    await this.link(event, payload, async (locked, tx) => {
      const reviewItems: GithubReviewItem[] = [];
      for (const pullRequest of pullRequests) {
        reviewItems.push(...(await this.linksService.linkPullRequest(locked, pullRequest, tx)));
      }
      return reviewItems;
    });
  }

  /** Koneksi berhenti jika Orbit tidak bisa membaca repositorinya lagi. */
  private async handleInstallation(event: WebhookEvent): Promise<void> {
    const { installationId } = event;
    if (installationId === null) {
      return;
    }
    const repositories = await this.appClient.listInstalledRepositories(installationId);
    await this.db.transaction(async (tx) => {
      await this.connectionsRepository.revokeExcept(
        installationId,
        repositories.map((repository) => repository.id),
        tx,
      );
      await this.eventsRepository.finish(event.id, { status: 'processed' }, tx);
    });
  }

  /** Tautan, perpindahan kartu, dan status event tersimpan bersama, jadi aman jika diulang. */
  private async link(
    event: WebhookEvent,
    payload: ActivityPayload,
    linkActivity: LinkActivity,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Koneksi bisa diputuskan selama pekerjaan mengantre. Dengan mengunci
      // barisnya, koneksi juga tidak bisa diputuskan di tengah penyimpanan.
      const connection =
        event.connectionId &&
        (await this.connectionsRepository.lockActiveById(event.connectionId, tx));
      if (!connection) {
        return this.eventsRepository.finish(event.id, { status: 'ignored' }, tx);
      }
      const reviewItems = await linkActivity(connection, tx);
      await this.automationService.run(connection, event, payload, tx);
      await this.eventsRepository.finish(
        event.id,
        reviewItems.length > 0 ? { reviewItems } : { status: 'processed' },
        tx,
      );
    });
  }

  private async retryLater(event: WebhookEvent, error: unknown): Promise<void> {
    // Pesan error database bisa berisi judul commit, jadi hanya namanya dicatat.
    const reason = error instanceof GithubUnavailableError ? error.message : getErrorName(error);
    this.logger.warn(`Webhook ${event.id} gagal diproses: ${reason}`);

    const attempts = event.attempts + 1;
    await this.db.transaction(async (tx) => {
      const isLast = attempts > MAX_RETRIES;
      await this.eventsRepository.recordFailure(
        event.id,
        { attempts, status: isLast ? 'failed' : 'received' },
        tx,
      );
      if (isLast) {
        if (event.connectionId) {
          await this.connectionsRepository.update(event.connectionId, { lastError: reason }, tx);
        }
      } else {
        await this.queue.send(event.id, tx, getDelaySeconds(attempts, error));
      }
    });
  }
}

/** 30 detik, 1, 2, 4, lalu 8 menit, atau lebih lama jika diminta GitHub. */
function getDelaySeconds(attempts: number, error: unknown): number {
  const delay = FIRST_DELAY_SECONDS * 2 ** (attempts - 1);
  const requested = error instanceof GithubUnavailableError ? error.retryAfterSeconds : undefined;
  return Math.max(delay, requested ?? 0);
}

function getErrorName(error: unknown): string {
  return error instanceof Error ? error.name : 'error tidak dikenal';
}
