import { Module } from '@nestjs/common';
import { ENV } from '../../config/config.module.js';
import { AccessModule } from '../access/access.module.js';
import { IssuesModule } from '../issues/issues.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { QaModule } from '../qa/qa.module.js';
import { DevelopmentLinksRepository } from './development-links.repository.js';
import { DevelopmentLinksService } from './development-links.service.js';
import { GithubAccessService } from './github-access.service.js';
import { GithubAccountsController } from './github-accounts.controller.js';
import { GithubAccountsService } from './github-accounts.service.js';
import { GithubAppClient } from './github-app.client.js';
import { GITHUB_CONFIG, createGithubConfig } from './github-config.js';
import { GithubIdentitiesRepository } from './github-identities.repository.js';
import { GithubTokensService } from './github-tokens.service.js';
import { GithubClient } from './github.client.js';
import { IssueDevelopmentController } from './issue-development.controller.js';
import { IssueDevelopmentService } from './issue-development.service.js';
import { IssueQaService } from './issue-qa.service.js';
import { KanbanAutomationService } from './kanban-automation.service.js';
import { ProjectActivityService } from './project-activity.service.js';
import { RepositoryConnectionsController } from './repository-connections.controller.js';
import { RepositoryConnectionsRepository } from './repository-connections.repository.js';
import { RepositoryConnectionsService } from './repository-connections.service.js';
import { RepositorySyncService } from './repository-sync.service.js';
import { WebhookEventsRepository } from './webhook-events.repository.js';
import { WebhookProcessor } from './webhook-processor.js';
import { WebhookQueue } from './webhook-queue.js';
import { WebhooksController } from './webhooks.controller.js';
import { WebhooksService } from './webhooks.service.js';

@Module({
  imports: [AccessModule, ProjectsModule, IssuesModule, QaModule],
  controllers: [
    GithubAccountsController,
    RepositoryConnectionsController,
    IssueDevelopmentController,
    WebhooksController,
  ],
  providers: [
    { provide: GITHUB_CONFIG, inject: [ENV], useFactory: createGithubConfig },
    GithubClient,
    GithubAppClient,
    GithubIdentitiesRepository,
    GithubTokensService,
    GithubAccountsService,
    GithubAccessService,
    RepositoryConnectionsRepository,
    RepositoryConnectionsService,
    RepositorySyncService,
    IssueDevelopmentService,
    IssueQaService,
    ProjectActivityService,
    WebhooksService,
    WebhookEventsRepository,
    WebhookQueue,
    WebhookProcessor,
    KanbanAutomationService,
    DevelopmentLinksService,
    DevelopmentLinksRepository,
  ],
})
export class GithubModule {}
