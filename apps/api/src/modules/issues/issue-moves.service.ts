import { Inject, Injectable } from '@nestjs/common';
import { canMoveIssue, moveNeedsReason } from '@orbit/contracts';
import type { Issue, IssueStatus, IssueTransition, MoveIssueInput } from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import type { ProjectAccess } from '../access/access.service.js';
import { ProjectsRepository } from '../projects/projects.repository.js';
import { QaRepository } from '../qa/qa.repository.js';
import { placeCard } from './board-position.js';
import { issueNotFoundError, versionConflictError } from './issue-errors.js';
import { IssuesRepository } from './issues.repository.js';

interface IssueMove {
  projectId: string;
  /** Dibaca setelah proyek dikunci. */
  issue: Issue;
  toStatus: IssueStatus;
  /** Tanpa tetangga, kartu ditaruh di akhir kolom. */
  neighbors?: Pick<MoveIssueInput, 'beforeIssueId' | 'afterIssueId'>;
  actorId: string;
  reason: string;
  source?: IssueTransition['source'];
  webhookEventId?: string;
}

@Injectable()
export class IssueMovesService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly projectsRepository: ProjectsRepository,
    private readonly issuesRepository: IssuesRepository,
    private readonly qaRepository: QaRepository,
  ) {}

  /** Perpindahan yang dilakukan orang di papan. */
  async move(access: ProjectAccess, issueId: string, input: MoveIssueInput): Promise<Issue> {
    const { projectId, userId } = access;
    const { toStatus, version, reason } = input;

    return this.db.transaction(async (tx) => {
      await this.projectsRepository.lockActive(projectId, tx);
      const issue = await this.issuesRepository.findById(projectId, issueId, tx);
      if (!issue) {
        throw issueNotFoundError();
      }
      if (issue.version !== version) {
        throw versionConflictError();
      }
      if (issue.status === 'review' && toStatus === 'done') {
        await this.assertNoPendingQa(projectId, issueId, tx);
      }
      return this.apply(
        { projectId, issue, toStatus, neighbors: input, actorId: userId, reason },
        tx,
      );
    });
  }

  private async assertNoPendingQa(
    projectId: string,
    issueId: string,
    executor: DatabaseExecutor,
  ): Promise<void> {
    const pending = await this.qaRepository.listPending({ projectId, issueId }, executor);
    if (pending.size > 0) {
      throw new AppError(409, {
        code: 'QA_DECISION_REQUIRED',
        message: 'Issue ini menunggu QA. Catat hasilnya di tab Development.',
      });
    }
  }

  /**
   * Inti perpindahan, dipakai papan, otomatisasi GitHub, dan QA. Pemanggil harus
   * sudah mengunci proyek di transaksi yang sama, agar posisi tetangga tidak
   * berubah di tengah perhitungan.
   */
  async apply(
    {
      projectId,
      issue,
      toStatus,
      neighbors = { beforeIssueId: null, afterIssueId: null },
      actorId,
      reason,
      source,
      webhookEventId,
    }: IssueMove,
    executor: DatabaseExecutor,
  ): Promise<Issue> {
    const issueId = issue.id;
    assertMoveAllowed(issue.status, toStatus, reason);
    if (issue.status !== toStatus && issue.sprint?.status === 'planned') {
      throw new AppError(409, {
        code: 'ISSUE_IN_PLANNED_SPRINT',
        message: 'Issue ini menunggu sprint dimulai, jadi belum bisa dipindahkan.',
      });
    }

    const column = await this.issuesRepository.listColumn(projectId, toStatus, issueId, executor);
    const placement = placeCard(column, neighbors);
    if (!placement) {
      throw new AppError(409, {
        code: 'BOARD_CHANGED',
        message: 'Susunan papan sudah berubah. Coba pindahkan lagi.',
      });
    }

    await this.issuesRepository.updatePositions(projectId, placement.renumbered, executor);
    await this.issuesRepository.update(
      projectId,
      issueId,
      issue.version,
      { status: toStatus, position: placement.position },
      executor,
    );
    if (issue.status !== toStatus) {
      await this.issuesRepository.addTransition(
        { issueId, fromStatus: issue.status, toStatus, actorId, reason, source, webhookEventId },
        executor,
      );
    }

    const moved = await this.issuesRepository.findById(projectId, issueId, executor);
    if (!moved) {
      throw issueNotFoundError();
    }
    return moved;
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
