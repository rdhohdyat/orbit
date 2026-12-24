import { Inject, Injectable, Logger } from '@nestjs/common';
import type { GithubReviewItem } from '@orbit/contracts';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import { DevelopmentLinksService } from './development-links.service.js';
import { GithubAppClient } from './github-app.client.js';
import { GithubUnauthorizedError, GithubUnavailableError } from './github-http.js';
import { RepositoryConnectionsRepository } from './repository-connections.repository.js';
import type { RepositoryConnectionRow } from './repository-connections.repository.js';
import { WebhookEventsRepository } from './webhook-events.repository.js';
import { WebhookQueue } from './webhook-queue.js';

/** Jam server dan jam GitHub bisa sedikit berbeda. */
const CLOCK_MARGIN_MS = 5 * 60 * 1000;

/** Memulihkan data yang terlewat, misalnya karena webhook tidak sampai. */
@Injectable()
export class RepositorySyncService {
  private readonly logger = new Logger(RepositorySyncService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly connectionsRepository: RepositoryConnectionsRepository,
    private readonly eventsRepository: WebhookEventsRepository,
    private readonly linksService: DevelopmentLinksService,
    private readonly appClient: GithubAppClient,
    private readonly queue: WebhookQueue,
  ) {}

  /** Mengembalikan false jika GitHub sedang terganggu. */
  async sync(connection: RepositoryConnectionRow): Promise<boolean> {
    try {
      await this.pull(connection);
      return true;
    } catch (error) {
      if (!(error instanceof GithubUnavailableError || error instanceof GithubUnauthorizedError)) {
        throw error;
      }
      this.logger.warn(`Sinkronisasi ${connection.id} gagal: ${error.message}`);
      await this.connectionsRepository.update(connection.id, { lastError: error.message }, this.db);
      return false;
    }
  }

  private async pull(connection: RepositoryConnectionRow): Promise<void> {
    // Dicatat sebelum mulai, jadi perubahan selama proses ini ikut terambil nanti.
    const startedAt = new Date();
    const { installationId, repositoryId } = connection;
    const repositories = await this.appClient.listInstalledRepositories(installationId);
    const repository = repositories.find((item) => item.id === repositoryId);
    if (!repository) {
      // Webhook pencabutannya mungkin tidak pernah sampai.
      return this.connectionsRepository.revokeExcept(
        installationId,
        repositories.map((item) => item.id),
        this.db,
      );
    }

    // Nama dan branch utama bisa berubah di GitHub.
    const current = { fullName: repository.full_name, defaultBranch: repository.default_branch };
    const pullRequests = await this.appClient.listPullRequests(
      { installationId, repositoryId, fullName: current.fullName },
      connection.lastSyncedAt && new Date(connection.lastSyncedAt.getTime() - CLOCK_MARGIN_MS),
    );

    await this.db.transaction(async (tx) => {
      const locked = await this.connectionsRepository.lockActiveById(connection.id, tx);
      if (!locked) {
        return;
      }
      const reviewItems: GithubReviewItem[] = [];
      for (const pullRequest of pullRequests) {
        reviewItems.push(...(await this.linksService.linkPullRequest(locked, pullRequest, tx)));
      }
      await this.eventsRepository.createReviews(locked.id, reviewItems, tx);
      for (const eventId of await this.eventsRepository.reopenFailed(locked.id, tx)) {
        await this.queue.send(eventId, tx);
      }
      await this.connectionsRepository.update(
        locked.id,
        { ...current, lastSyncedAt: startedAt, lastError: null },
        tx,
      );
    });
  }
}
