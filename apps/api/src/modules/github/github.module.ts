import { Module } from '@nestjs/common';
import { ENV } from '../../config/config.module.js';
import { AccessModule } from '../access/access.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { GithubAccessService } from './github-access.service.js';
import { GithubAccountsController } from './github-accounts.controller.js';
import { GithubAccountsService } from './github-accounts.service.js';
import { GITHUB_CONFIG, createGithubConfig } from './github-config.js';
import { GithubIdentitiesRepository } from './github-identities.repository.js';
import { GithubTokensService } from './github-tokens.service.js';
import { GithubClient } from './github.client.js';
import { RepositoryConnectionsController } from './repository-connections.controller.js';
import { RepositoryConnectionsRepository } from './repository-connections.repository.js';
import { RepositoryConnectionsService } from './repository-connections.service.js';

@Module({
  imports: [AccessModule, ProjectsModule],
  controllers: [GithubAccountsController, RepositoryConnectionsController],
  providers: [
    { provide: GITHUB_CONFIG, inject: [ENV], useFactory: createGithubConfig },
    GithubClient,
    GithubIdentitiesRepository,
    GithubTokensService,
    GithubAccountsService,
    GithubAccessService,
    RepositoryConnectionsRepository,
    RepositoryConnectionsService,
  ],
})
export class GithubModule {}
