import { Injectable } from '@nestjs/common';
import type { IssueDevelopment } from '@orbit/contracts';
import type { ProjectAccess } from '../access/access.service.js';
import { issueNotFoundError } from '../issues/issue-errors.js';
import { IssuesRepository } from '../issues/issues.repository.js';
import { DevelopmentLinksRepository } from './development-links.repository.js';
import { RepositoryConnectionsService } from './repository-connections.service.js';

const MAX_BRANCHES = 10;
const MAX_COMMITS = 5;

/** Aktivitas GitHub untuk satu issue. */
@Injectable()
export class IssueDevelopmentService {
  constructor(
    private readonly issuesRepository: IssuesRepository,
    private readonly connectionsService: RepositoryConnectionsService,
    private readonly linksRepository: DevelopmentLinksRepository,
  ) {}

  async get(access: ProjectAccess, issueId: string): Promise<IssueDevelopment> {
    if (!(await this.issuesRepository.findById(access.projectId, issueId))) {
      throw issueNotFoundError();
    }
    const { github, readableId } = await this.connectionsService.read(access);
    if (!readableId) {
      return { ...github, activity: null };
    }

    const target = { issueId, connectionId: readableId };
    const [branches, commits, pullRequests] = await Promise.all([
      this.linksRepository.listActivity(target, 'branch', MAX_BRANCHES),
      this.linksRepository.listActivity(target, 'commit', MAX_COMMITS),
      this.linksRepository.listPullRequests(target),
    ]);
    return { ...github, activity: { branches, commits, pullRequests } };
  }
}
