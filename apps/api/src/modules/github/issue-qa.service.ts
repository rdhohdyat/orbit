import { Inject, Injectable } from '@nestjs/common';
import type { Issue, SubmitQaInput } from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import type { ProjectAccess } from '../access/access.service.js';
import { issueNotFoundError, versionConflictError } from '../issues/issue-errors.js';
import { IssueMovesService } from '../issues/issue-moves.service.js';
import { IssuesRepository } from '../issues/issues.repository.js';
import { ProjectsRepository } from '../projects/projects.repository.js';
import { QaRepository } from '../qa/qa.repository.js';
import { RepositoryConnectionsService } from './repository-connections.service.js';

/** Mencatat keputusan penguji untuk satu versi, lalu memindahkan kartunya. */
@Injectable()
export class IssueQaService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly connectionsService: RepositoryConnectionsService,
    private readonly projectsRepository: ProjectsRepository,
    private readonly issuesRepository: IssuesRepository,
    private readonly issueMovesService: IssueMovesService,
    private readonly qaRepository: QaRepository,
  ) {}

  async submit(access: ProjectAccess, issueId: string, input: SubmitQaInput): Promise<Issue> {
    const { projectId, userId } = access;
    const { result, reason, testedSha } = input;
    const { readableId } = await this.connectionsService.read(access);
    if (!readableId) {
      throw new AppError(403, {
        code: 'REPOSITORY_ACCESS_REQUIRED',
        message: 'Keputusan QA memerlukan izin baca di repositori proyek ini.',
      });
    }

    return this.db.transaction(async (tx) => {
      await this.projectsRepository.lockActive(projectId, tx);
      const issue = await this.issuesRepository.findById(projectId, issueId, tx);
      if (!issue) {
        throw issueNotFoundError();
      }
      if (issue.version !== input.version) {
        throw versionConflictError();
      }
      const pending = (await this.qaRepository.listPending({ projectId, issueId }, tx)).get(
        issueId,
      );
      if (pending?.testedSha !== testedSha) {
        throw new AppError(409, {
          code: 'QA_VERSION_OUTDATED',
          message: 'Versi yang Anda uji sudah bukan yang terbaru. Muat ulang, lalu uji lagi.',
        });
      }

      const { connectionId, pullRequestNumber } = pending;
      await this.qaRepository.create(
        { issueId, connectionId, pullRequestNumber, testedSha, result, reason, actorId: userId },
        tx,
      );
      return this.issueMovesService.apply(
        {
          projectId,
          issue,
          toStatus: result === 'passed' ? 'done' : 'in_progress',
          actorId: userId,
          reason,
          source: 'qa',
        },
        tx,
      );
    });
  }
}
