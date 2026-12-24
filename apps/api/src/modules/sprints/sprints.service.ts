import { Inject, Injectable } from '@nestjs/common';
import { canManageSprints } from '@orbit/contracts';
import type { Sprint, SprintInput, SprintReport } from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { assertAllowed } from '../access/access.service.js';
import type { ProjectAccess } from '../access/access.service.js';
import { sprintNotActiveError } from '../issues/issue-errors.js';
import { IssuesRepository } from '../issues/issues.repository.js';
import { SprintIssuesRepository } from '../issues/sprint-issues.repository.js';
import type { ReportRow } from '../issues/sprint-issues.repository.js';
import { ProjectsRepository } from '../projects/projects.repository.js';
import { QaRepository } from '../qa/qa.repository.js';
import { SprintIssueMover } from './sprint-issue-mover.js';
import { SprintsRepository } from './sprints.repository.js';

@Injectable()
export class SprintsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly projectsRepository: ProjectsRepository,
    private readonly issuesRepository: IssuesRepository,
    private readonly sprintsRepository: SprintsRepository,
    private readonly sprintIssuesRepository: SprintIssuesRepository,
    private readonly qaRepository: QaRepository,
    private readonly sprintIssueMover: SprintIssueMover,
  ) {}

  list(access: ProjectAccess): Promise<Sprint[]> {
    return this.sprintsRepository.list(access.projectId);
  }

  create(access: ProjectAccess, input: SprintInput): Promise<Sprint> {
    return this.change(access, async (tx) => {
      const sprintId = await this.sprintsRepository.create(access.projectId, input, tx);
      return this.requireSprint(access.projectId, sprintId, tx);
    });
  }

  update(access: ProjectAccess, sprintId: string, input: SprintInput): Promise<Sprint> {
    const { projectId } = access;
    return this.change(access, async (tx) => {
      assertNotClosed(await this.requireSprint(projectId, sprintId, tx));
      await this.sprintsRepository.update(projectId, sprintId, input, tx);
      return this.requireSprint(projectId, sprintId, tx);
    });
  }

  /** Semua issue masuk, atau tidak sama sekali. */
  addIssues(access: ProjectAccess, sprintId: string, issueIds: string[]): Promise<Sprint> {
    const { projectId, userId } = access;
    return this.change(access, async (tx) => {
      const sprint = await this.requireSprint(projectId, sprintId, tx);
      assertNotClosed(sprint);

      const candidates = await this.issuesRepository.listPlannable(projectId, issueIds, tx);
      if (candidates.length !== issueIds.length) {
        throw new AppError(409, {
          code: 'ISSUE_NOT_PLANNABLE',
          message: 'Hanya issue Backlog di proyek ini yang belum masuk sprint yang bisa dipilih.',
        });
      }

      const isActive = sprint.status === 'active';
      await this.sprintIssuesRepository.add(
        { projectId, sprintId, issueIds, scope: isActive ? 'added' : 'initial' },
        tx,
      );
      if (isActive) {
        await this.sprintIssueMover.move(
          {
            projectId,
            issues: candidates,
            toStatus: 'todo',
            source: 'manual',
            actorId: userId,
            reason: `Ditambahkan ke sprint ${sprint.name}`,
          },
          tx,
        );
      }
      return this.requireSprint(projectId, sprintId, tx);
    });
  }

  async removeIssue(access: ProjectAccess, sprintId: string, issueId: string): Promise<void> {
    await this.change(access, async (tx) => {
      assertPlanned(await this.requireSprint(access.projectId, sprintId, tx));
      if (!(await this.sprintIssuesRepository.remove(sprintId, issueId, tx))) {
        throw new AppError(404, {
          code: 'NOT_FOUND',
          message: 'Issue ini tidak ada di dalam sprint.',
        });
      }
    });
  }

  start(access: ProjectAccess, sprintId: string): Promise<Sprint> {
    const { projectId, userId } = access;
    return this.change(access, async (tx) => {
      assertPlanned(await this.requireSprint(projectId, sprintId, tx));
      if (await this.sprintIssuesRepository.findActiveSprintId(projectId, tx)) {
        throw new AppError(409, {
          code: 'SPRINT_ALREADY_ACTIVE',
          message: 'Masih ada sprint yang berjalan. Tutup sprint itu lebih dulu.',
        });
      }

      await this.sprintsRepository.update(
        projectId,
        sprintId,
        { status: 'active', startedAt: new Date() },
        tx,
      );
      await this.sprintIssueMover.move(
        {
          projectId,
          issues: await this.sprintIssuesRepository.listCurrent(sprintId, tx),
          toStatus: 'todo',
          source: 'sprint_start',
          actorId: userId,
        },
        tx,
      );
      return this.requireSprint(projectId, sprintId, tx);
    });
  }

  close(access: ProjectAccess, sprintId: string): Promise<Sprint> {
    const { projectId, userId } = access;
    return this.change(access, async (tx) => {
      const sprint = await this.requireSprint(projectId, sprintId, tx);
      if (sprint.status !== 'active') {
        throw sprintNotActiveError();
      }

      // Hasil disimpan sebelum issue dipindahkan. Jika dibalik, laporan
      // mencatat Backlog untuk semua issue yang belum selesai.
      const pendingQa = await this.qaRepository.listPending({ projectId }, tx);
      await this.sprintIssuesRepository.saveFinalResults(sprintId, [...pendingQa.keys()], tx);
      const current = await this.sprintIssuesRepository.listCurrent(sprintId, tx);
      await this.sprintIssueMover.move(
        {
          projectId,
          issues: current.filter((issue) => issue.status !== 'done'),
          toStatus: 'backlog',
          source: 'sprint_close',
          actorId: userId,
        },
        tx,
      );
      await this.sprintIssuesRepository.release(sprintId, tx);
      await this.sprintsRepository.update(
        projectId,
        sprintId,
        { status: 'closed', closedAt: new Date() },
        tx,
      );
      return this.requireSprint(projectId, sprintId, tx);
    });
  }

  async getReport(access: ProjectAccess, sprintId: string): Promise<SprintReport> {
    const sprint = await this.requireSprint(access.projectId, sprintId);
    const rows =
      sprint.status === 'closed'
        ? await this.sprintIssuesRepository.listFinal(sprintId)
        : await this.listCurrentRows(access.projectId, sprintId);

    const addedCount = rows.filter((row) => row.scope === 'added').length;
    const doneCount = rows.filter((row) => row.status === 'done').length;
    return {
      sprint,
      initialCount: rows.length - addedCount,
      addedCount,
      doneCount,
      unfinishedCount: rows.length - doneCount,
      issues: rows
        .map(({ code, title, scope, status, isAwaitingQa }) => ({
          code,
          title,
          scope,
          status,
          isAwaitingQa,
        }))
        // `numeric` menaruh TOK-9 sebelum TOK-10.
        .toSorted((a, b) => a.code.localeCompare(b.code, 'id', { numeric: true })),
    };
  }

  private async listCurrentRows(projectId: string, sprintId: string): Promise<ReportRow[]> {
    const [rows, pendingQa] = await Promise.all([
      this.sprintIssuesRepository.listCurrent(sprintId),
      this.qaRepository.listPending({ projectId }),
    ]);
    return rows.map((row) => ({ ...row, isAwaitingQa: pendingQa.has(row.id) }));
  }

  /**
   * Semua perubahan sprint memeriksa peran, lalu mengunci proyek. Karena
   * berjalan bergantian, dua sprint tidak bisa dimulai bersamaan.
   */
  private async change<T>(
    { role, projectId }: ProjectAccess,
    action: (tx: DatabaseExecutor) => Promise<T>,
  ): Promise<T> {
    assertAllowed(canManageSprints(role));
    return this.db.transaction(async (tx) => {
      await this.projectsRepository.lockActive(projectId, tx);
      return action(tx);
    });
  }

  private async requireSprint(
    projectId: string,
    sprintId: string,
    executor?: DatabaseExecutor,
  ): Promise<Sprint> {
    const sprint = await this.sprintsRepository.findById(projectId, sprintId, executor);
    if (!sprint) {
      throw new AppError(404, { code: 'NOT_FOUND', message: 'Sprint tidak ditemukan.' });
    }
    return sprint;
  }
}

function assertPlanned(sprint: Sprint): void {
  if (sprint.status !== 'planned') {
    throw new AppError(409, {
      code: 'SPRINT_NOT_PLANNED',
      message: 'Sprint ini sudah dimulai.',
    });
  }
}

function assertNotClosed(sprint: Sprint): void {
  if (sprint.status === 'closed') {
    throw new AppError(409, {
      code: 'SPRINT_CLOSED',
      message: 'Sprint ini sudah ditutup dan tidak bisa diubah.',
    });
  }
}
