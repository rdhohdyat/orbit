import { Injectable, Logger } from '@nestjs/common';
import type { IssueDevelopment, IssueTransition } from '@orbit/contracts';
import type { ProjectAccess } from '../access/access.service.js';
import { issueNotFoundError } from '../issues/issue-errors.js';
import { IssuesRepository } from '../issues/issues.repository.js';
import { IssuesService } from '../issues/issues.service.js';
import { QaRepository } from '../qa/qa.repository.js';
import { DevelopmentLinksRepository } from './development-links.repository.js';
import { RepositoryConnectionsService } from './repository-connections.service.js';

const MAX_BRANCHES = 10;
const MAX_COMMITS = 5;

/** Aktivitas GitHub dan riwayat status untuk satu issue. */
@Injectable()
export class IssueDevelopmentService {
  private readonly logger = new Logger(IssueDevelopmentService.name);

  constructor(
    private readonly issuesRepository: IssuesRepository,
    private readonly issuesService: IssuesService,
    private readonly connectionsService: RepositoryConnectionsService,
    private readonly linksRepository: DevelopmentLinksRepository,
    private readonly qaRepository: QaRepository,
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
    const [branches, commits, pullRequests, pendingQa] = await Promise.all([
      this.linksRepository.listActivity(target, 'branch', MAX_BRANCHES),
      this.linksRepository.listActivity(target, 'commit', MAX_COMMITS),
      this.linksRepository.listPullRequests(target),
      this.qaRepository.listPending({ projectId: access.projectId, issueId }),
    ]);
    const qa = pendingQa.get(issueId);
    return {
      ...github,
      activity: {
        branches,
        commits,
        pullRequests,
        pendingQa: qa
          ? { pullRequest: String(qa.pullRequestNumber), testedSha: qa.testedSha }
          : null,
      },
    };
  }

  /**
   * Riwayat selalu terlihat, tetapi alasan dari GitHub menyebut nama branch dan
   * nomor PR. Alasan itu hanya untuk yang boleh membaca repositorinya.
   */
  async listTransitions(access: ProjectAccess, issueId: string): Promise<IssueTransition[]> {
    const transitions = await this.issuesService.listTransitions(access, issueId);
    const readableId = transitions.some((item) => item.source === 'github')
      ? await this.findReadableId(access)
      : undefined;
    return transitions.map(({ connectionId, ...item }) => {
      const isReadable = item.source !== 'github' || (connectionId && connectionId === readableId);
      return isReadable ? item : { ...item, reason: '' };
    });
  }

  private async findReadableId(access: ProjectAccess): Promise<string | undefined> {
    try {
      return (await this.connectionsService.read(access)).readableId;
    } catch (error) {
      // Riwayat harus tetap bisa dibuka saat GitHub terganggu.
      this.logger.warn(`Izin baca tidak bisa diperiksa: ${String(error)}`);
      return undefined;
    }
  }
}
