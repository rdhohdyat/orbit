import { Inject, Injectable } from '@nestjs/common';
import { canMoveIssue, moveNeedsReason } from '@orbit/contracts';
import type { Issue, IssueStatus, MoveIssueInput } from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import type { ProjectAccess } from '../access/access.service.js';
import { ProjectsRepository } from '../projects/projects.repository.js';
import { placeCard } from './board-position.js';
import { issueNotFoundError, versionConflictError } from './issue-errors.js';
import { IssuesRepository } from './issues.repository.js';

@Injectable()
export class IssueMovesService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly projectsRepository: ProjectsRepository,
    private readonly issuesRepository: IssuesRepository,
  ) {}

  async move(access: ProjectAccess, issueId: string, input: MoveIssueInput): Promise<Issue> {
    const { projectId, userId } = access;
    const { toStatus, version, reason } = input;

    return this.db.transaction(async (tx) => {
      // Perpindahan di satu proyek berjalan bergantian, jadi posisi tetangga
      // tidak berubah di tengah perhitungan.
      await this.projectsRepository.lockActive(projectId, tx);

      const issue = await this.issuesRepository.findById(projectId, issueId, tx);
      if (!issue) {
        throw issueNotFoundError();
      }
      if (issue.version !== version) {
        throw versionConflictError();
      }
      assertMoveAllowed(issue.status, toStatus, reason);
      if (issue.status !== toStatus && issue.sprint?.status === 'planned') {
        throw new AppError(409, {
          code: 'ISSUE_IN_PLANNED_SPRINT',
          message: 'Issue ini menunggu sprint dimulai, jadi belum bisa dipindahkan.',
        });
      }

      const column = await this.issuesRepository.listColumn(projectId, toStatus, issueId, tx);
      const placement = placeCard(column, input);
      if (!placement) {
        throw new AppError(409, {
          code: 'BOARD_CHANGED',
          message: 'Susunan papan sudah berubah. Coba pindahkan lagi.',
        });
      }

      await this.issuesRepository.updatePositions(projectId, placement.renumbered, tx);
      await this.issuesRepository.update(
        projectId,
        issueId,
        version,
        { status: toStatus, position: placement.position },
        tx,
      );
      if (issue.status !== toStatus) {
        await this.issuesRepository.addTransition(
          { issueId, fromStatus: issue.status, toStatus, actorId: userId, reason },
          tx,
        );
      }

      const moved = await this.issuesRepository.findById(projectId, issueId, tx);
      if (!moved) {
        throw issueNotFoundError();
      }
      return moved;
    });
  }
}

function assertMoveAllowed(from: IssueStatus, to: IssueStatus, reason: string): void {
  if (!canMoveIssue(from, to)) {
    throw new AppError(409, {
      code: 'TRANSITION_NOT_ALLOWED',
      message: 'Status tidak bisa dilompati. Pindahkan kartu satu tahap demi satu tahap.',
    });
  }
  if (moveNeedsReason(from, to) && reason === '') {
    throw new AppError(400, {
      code: 'REASON_REQUIRED',
      message: 'Tulis alasan mengembalikan issue ini.',
    });
  }
}
