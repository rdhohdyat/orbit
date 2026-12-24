import { Injectable } from '@nestjs/common';
import type { IssueGithub } from '@orbit/contracts';
import type { ProjectAccess } from '../access/access.service.js';
import { QaRepository } from '../qa/qa.repository.js';
import { DevelopmentLinksRepository } from './development-links.repository.js';
import { getSignals, isActivePullRequest } from './issue-signals.js';
import { RepositoryConnectionsService } from './repository-connections.service.js';

/** Ringkasan GitHub untuk semua issue di papan. */
@Injectable()
export class ProjectActivityService {
  constructor(
    private readonly connectionsService: RepositoryConnectionsService,
    private readonly linksRepository: DevelopmentLinksRepository,
    private readonly qaRepository: QaRepository,
  ) {}

  /** Kosong jika proyek tidak terhubung atau pengguna tidak boleh membaca repositorinya. */
  async list(access: ProjectAccess): Promise<IssueGithub[]> {
    const { readableId } = await this.connectionsService.read(access);
    if (!readableId) {
      return [];
    }
    const [rows, pendingQa] = await Promise.all([
      this.linksRepository.listPullRequests({ connectionId: readableId }),
      this.qaRepository.listPending({ projectId: access.projectId }),
    ]);

    const byIssue = new Map<string, typeof rows>();
    for (const row of rows) {
      byIssue.set(row.issueId, [...(byIssue.get(row.issueId) ?? []), row]);
    }
    return [...byIssue].flatMap(([issueId, pullRequests]) => {
      // Urutannya dari yang terbaru. PR yang masih berjalan lebih penting.
      const shown = pullRequests.find(isActivePullRequest) ?? pullRequests[0];
      if (!shown) {
        return [];
      }
      const { key, state, reviewState, checks } = shown;
      return {
        issueId,
        pullRequest: { key, state, reviewState, checks: checks.state },
        signals: getSignals(pullRequests, pendingQa.has(issueId)),
      };
    });
  }
}
