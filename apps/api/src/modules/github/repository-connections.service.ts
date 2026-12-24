import { Inject, Injectable } from '@nestjs/common';
import { canManageRepositories } from '@orbit/contracts';
import type {
  AvailableRepository,
  ConnectRepositoryInput,
  ProjectGithub,
  RepositoryConnection,
  UpdateConnectionInput,
} from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import { assertAllowed, assertNotArchived } from '../access/access.service.js';
import type { ProjectAccess } from '../access/access.service.js';
import { ProjectsRepository } from '../projects/projects.repository.js';
import { GithubAccessService } from './github-access.service.js';
import { githubUnavailableError } from './github-errors.js';
import { GithubTokensService } from './github-tokens.service.js';
import { GithubClient } from './github.client.js';
import type { GithubRepository } from './github.client.js';
import { RepositoryConnectionsRepository } from './repository-connections.repository.js';
import { RepositorySyncService } from './repository-sync.service.js';
import { WebhookEventsRepository } from './webhook-events.repository.js';

@Injectable()
export class RepositoryConnectionsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly projectsRepository: ProjectsRepository,
    private readonly connectionsRepository: RepositoryConnectionsRepository,
    private readonly eventsRepository: WebhookEventsRepository,
    private readonly syncService: RepositorySyncService,
    private readonly accessService: GithubAccessService,
    private readonly tokensService: GithubTokensService,
    private readonly githubClient: GithubClient,
  ) {}

  async get(access: ProjectAccess): Promise<ProjectGithub> {
    return (await this.read(access)).github;
  }

  /** `readableId` hanya diisi jika pengguna boleh membaca repositorinya di GitHub. */
  async read({
    userId,
    projectId,
    role,
  }: ProjectAccess): Promise<{ github: ProjectGithub; readableId?: string }> {
    const connection = await this.connectionsRepository.findLatest(projectId);
    if (connection?.status !== 'active') {
      return { github: { connection: null, isRevoked: connection?.status === 'revoked' } };
    }

    const isAutomationEnabled = connection.automationEnabled;
    const access = await this.accessService.check(userId, connection);
    if (!access.isGranted) {
      return {
        github: {
          connection: { access: 'denied', reason: access.reason, isAutomationEnabled },
          isRevoked: false,
        },
      };
    }
    const visible: RepositoryConnection = {
      access: 'granted',
      isAutomationEnabled,
      fullName: connection.fullName,
      url: `https://github.com/${connection.fullName}`,
      defaultBranch: connection.defaultBranch,
      lastSyncedAt: connection.lastSyncedAt?.toISOString() ?? null,
      hasSyncFailed: connection.lastError !== null,
      needsReview: canManageRepositories(role)
        ? await this.eventsRepository.listReviewItems(connection.id)
        : [],
    };
    return { github: { connection: visible, isRevoked: false }, readableId: connection.id };
  }

  /** Repositori yang boleh dihubungkan pengguna: ia harus admin di GitHub. */
  async listAvailable({ userId, role }: ProjectAccess): Promise<AvailableRepository[]> {
    assertAllowed(canManageRepositories(role));

    const groups = await this.tokensService.withToken(userId, async (token) => {
      const installations = await this.githubClient.listInstallations(token);
      return Promise.all(
        installations.map(async ({ id }) => ({
          installationId: id,
          repositories: await this.githubClient.listRepositories(token, id),
        })),
      );
    });
    return groups
      .flatMap(({ installationId, repositories }) =>
        repositories.filter(isRepositoryAdmin).map((repository) => ({
          installationId,
          repositoryId: repository.id,
          fullName: repository.full_name,
        })),
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }

  async connect(access: ProjectAccess, input: ConnectRepositoryInput): Promise<ProjectGithub> {
    const { userId, projectId, role, projectStatus } = access;
    assertAllowed(canManageRepositories(role));
    assertNotArchived(projectStatus);
    const repository = await this.requireOwnRepository(userId, input);

    const connection = await this.db.transaction(async (tx) => {
      await this.projectsRepository.lockActive(projectId, tx);
      if (await this.connectionsRepository.findActive(projectId, tx)) {
        throw new AppError(409, {
          code: 'PROJECT_ALREADY_CONNECTED',
          message: 'Proyek ini sudah terhubung ke repositori. Putuskan dulu koneksinya.',
        });
      }
      const created = await this.connectionsRepository.create(
        {
          projectId,
          installationId: input.installationId,
          repositoryId: repository.id,
          fullName: repository.full_name,
          defaultBranch: repository.default_branch,
        },
        tx,
      );
      if (!created) {
        // Jangan menyebut proyek atau workspace yang memakainya.
        throw new AppError(409, {
          code: 'REPOSITORY_ALREADY_CONNECTED',
          message: 'Repositori ini sudah terhubung ke proyek lain di Orbit.',
        });
      }
      return created;
    });
    // Mengambil PR yang sudah ada. Jika gagal, koneksinya tetap berlaku dan
    // pengguna bisa menyinkronkan ulang.
    await this.syncService.sync(connection);
    return this.get(access);
  }

  async sync(access: ProjectAccess): Promise<ProjectGithub> {
    assertAllowed(canManageRepositories(access.role));
    assertNotArchived(access.projectStatus);
    const connection = await this.connectionsRepository.findActive(access.projectId);
    if (connection && !(await this.syncService.sync(connection))) {
      throw githubUnavailableError();
    }
    return this.get(access);
  }

  async update(access: ProjectAccess, input: UpdateConnectionInput): Promise<ProjectGithub> {
    assertAllowed(canManageRepositories(access.role));
    assertNotArchived(access.projectStatus);
    const connection = await this.connectionsRepository.findActive(access.projectId);
    if (!connection) {
      throw new AppError(409, {
        code: 'PROJECT_NOT_CONNECTED',
        message: 'Proyek ini belum terhubung ke repositori.',
      });
    }
    await this.connectionsRepository.update(
      connection.id,
      { automationEnabled: input.isAutomationEnabled },
      this.db,
    );
    return this.get(access);
  }

  /** Tetap diizinkan pada proyek arsip, agar repositorinya bisa dipakai lagi. */
  async disconnect({ projectId, role }: ProjectAccess): Promise<void> {
    assertAllowed(canManageRepositories(role));
    await this.connectionsRepository.disconnect(projectId);
  }

  /** ID dari browser bisa dipalsukan, jadi dicocokkan lagi dengan daftar GitHub. */
  private async requireOwnRepository(
    userId: string,
    { installationId, repositoryId }: ConnectRepositoryInput,
  ): Promise<GithubRepository> {
    const repository = await this.tokensService.withToken(userId, async (token) => {
      const installations = await this.githubClient.listInstallations(token);
      if (!installations.some((installation) => installation.id === installationId)) {
        return undefined;
      }
      const repositories = await this.githubClient.listRepositories(token, installationId);
      return repositories.find((item) => item.id === repositoryId && isRepositoryAdmin(item));
    });
    if (!repository) {
      throw new AppError(403, {
        code: 'REPOSITORY_NOT_ALLOWED',
        message: 'Anda harus menjadi admin repositori ini di GitHub untuk menghubungkannya.',
      });
    }
    return repository;
  }
}

function isRepositoryAdmin(repository: GithubRepository): boolean {
  return repository.permissions?.admin === true;
}
