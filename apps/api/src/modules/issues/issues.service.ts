import { Inject, Injectable } from '@nestjs/common';
import { canDeleteIssue, canManageSprints } from '@orbit/contracts';
import type {
  CreateIssueInput,
  Issue,
  IssueSearchResult,
  IssueSummary,
  ListIssuesQuery,
  MyIssue,
  MyIssuesView,
  Person,
  UpdateIssueInput,
} from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { AccessService, assertAllowed } from '../access/access.service.js';
import type { ProjectAccess } from '../access/access.service.js';
import { ProjectsRepository } from '../projects/projects.repository.js';
import { bottomPosition } from './board-position.js';
import { issueNotFoundError, sprintNotActiveError, versionConflictError } from './issue-errors.js';
import { IssuesRepository } from './issues.repository.js';
import type { StoredTransition } from './issues.repository.js';
import { SprintIssuesRepository } from './sprint-issues.repository.js';

@Injectable()
export class IssuesService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly accessService: AccessService,
    private readonly projectsRepository: ProjectsRepository,
    private readonly issuesRepository: IssuesRepository,
    private readonly sprintIssuesRepository: SprintIssuesRepository,
  ) {}

  async create(access: ProjectAccess, input: CreateIssueInput): Promise<Issue> {
    const { projectId, userId, role } = access;
    const { labels, sprintId, ...fields } = input;
    // Menambah issue ke sprint aktif mengubah cakupan yang sudah disepakati.
    assertAllowed(sprintId === null || canManageSprints(role));

    return this.db.transaction(async (tx) => {
      // Mengambil nomor sekaligus mengunci proyek sampai transaksi selesai.
      const number = await this.projectsRepository.takeIssueNumber(projectId, tx);
      await this.assertAssignable(access, input.assigneeId, tx);

      const column = await this.issuesRepository.listColumn(projectId, input.status, null, tx);

      const issueId = await this.issuesRepository.create(
        { ...fields, projectId, number, position: bottomPosition(column), creatorId: userId },
        tx,
      );
      await this.issuesRepository.setLabels(projectId, issueId, labels, tx);
      if (sprintId !== null) {
        await this.addToActiveSprint(projectId, sprintId, issueId, tx);
      }
      return this.requireIssue(projectId, issueId, tx);
    });
  }

  list(access: ProjectAccess, query: ListIssuesQuery): Promise<IssueSummary[]> {
    return this.issuesRepository.list(access.projectId, query);
  }

  async getByNumber(access: ProjectAccess, number: number): Promise<Issue> {
    const issue = await this.issuesRepository.findByNumber(access.projectId, number);
    if (!issue) {
      throw issueNotFoundError();
    }
    return issue;
  }

  async update(access: ProjectAccess, issueId: string, input: UpdateIssueInput): Promise<Issue> {
    const { projectId } = access;
    const { version, labels, ...fields } = input;

    return this.db.transaction(async (tx) => {
      await this.projectsRepository.lockActive(projectId, tx);
      await this.requireIssue(projectId, issueId, tx);
      await this.assertAssignable(access, input.assigneeId, tx);

      if (!(await this.issuesRepository.update(projectId, issueId, version, fields, tx))) {
        throw versionConflictError();
      }
      await this.issuesRepository.setLabels(projectId, issueId, labels, tx);
      return this.requireIssue(projectId, issueId, tx);
    });
  }

  async remove(access: ProjectAccess, issueId: string): Promise<void> {
    const { projectId, userId, role } = access;

    await this.db.transaction(async (tx) => {
      await this.projectsRepository.lockActive(projectId, tx);
      const issue = await this.requireIssue(projectId, issueId, tx);
      assertAllowed(canDeleteIssue(role, issue.creator.id === userId));
      await this.sprintIssuesRepository.removeFromOpenSprint(issueId, tx);
      await this.issuesRepository.softDelete(projectId, issueId, tx);
    });
  }

  async listTransitions(access: ProjectAccess, issueId: string): Promise<StoredTransition[]> {
    await this.requireIssue(access.projectId, issueId);
    return this.issuesRepository.listTransitions(issueId);
  }

  listAssignees(access: ProjectAccess): Promise<Person[]> {
    return this.issuesRepository.listAssignees(access.workspaceId, access.projectId);
  }

  listLabels(access: ProjectAccess): Promise<string[]> {
    return this.issuesRepository.listLabels(access.projectId);
  }

  /** Mencari di semua proyek workspace yang boleh dilihat pengguna. */
  async search(userId: string, workspaceId: string, text: string): Promise<IssueSearchResult[]> {
    const access = await this.accessService.requireWorkspace(userId, workspaceId);
    return this.issuesRepository.search(access, text);
  }

  /** Issue yang ditugaskan kepada pengguna di semua proyek yang boleh ia lihat. */
  async listMine(userId: string, workspaceId: string, view: MyIssuesView): Promise<MyIssue[]> {
    const access = await this.accessService.requireWorkspace(userId, workspaceId);
    return this.issuesRepository.listAssigned(access, view);
  }

  private async addToActiveSprint(
    projectId: string,
    sprintId: string,
    issueId: string,
    executor: DatabaseExecutor,
  ): Promise<void> {
    const activeId = await this.sprintIssuesRepository.findActiveSprintId(projectId, executor);
    if (activeId !== sprintId) {
      throw sprintNotActiveError();
    }
    await this.sprintIssuesRepository.add(
      { projectId, sprintId, issueIds: [issueId], scope: 'added' },
      executor,
    );
  }

  private async requireIssue(
    projectId: string,
    issueId: string,
    executor?: DatabaseExecutor,
  ): Promise<Issue> {
    const issue = await this.issuesRepository.findById(projectId, issueId, executor);
    if (!issue) {
      throw issueNotFoundError();
    }
    return issue;
  }

  private async assertAssignable(
    { workspaceId, projectId }: ProjectAccess,
    assigneeId: string | null,
    executor: DatabaseExecutor,
  ): Promise<void> {
    if (assigneeId === null) {
      return;
    }
    const people = await this.issuesRepository.listAssignees(workspaceId, projectId, executor);
    if (!people.some((person) => person.id === assigneeId)) {
      throw new AppError(400, {
        code: 'ASSIGNEE_NOT_ALLOWED',
        message: 'Penanggung jawab harus punya akses ke proyek ini.',
      });
    }
  }
}
