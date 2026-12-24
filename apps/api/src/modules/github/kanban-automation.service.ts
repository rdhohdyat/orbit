import { Injectable, Logger } from '@nestjs/common';
import type { DatabaseExecutor } from '../../database/database.module.js';
import { IssueMovesService } from '../issues/issue-moves.service.js';
import { IssuesRepository } from '../issues/issues.repository.js';
import { ProjectsRepository } from '../projects/projects.repository.js';
import { decideAfterPush, decideMove, readTrigger } from './automation-rules.js';
import type { AutomationContext, AutomationTrigger } from './automation-rules.js';
import { DevelopmentLinksRepository } from './development-links.repository.js';
import { GithubIdentitiesRepository } from './github-identities.repository.js';
import type { LockedConnection } from './repository-connections.repository.js';
import type { WebhookEvent } from './webhook-events.repository.js';
import type { ActivityPayload } from './webhook-payload.js';

/**
 * Menerapkan keputusan `automation-rules.ts` ke papan. Dipanggil setelah
 * aktivitasnya ditautkan, di transaksi yang sama.
 */
@Injectable()
export class KanbanAutomationService {
  private readonly logger = new Logger(KanbanAutomationService.name);

  constructor(
    private readonly linksRepository: DevelopmentLinksRepository,
    private readonly identitiesRepository: GithubIdentitiesRepository,
    private readonly projectsRepository: ProjectsRepository,
    private readonly issuesRepository: IssuesRepository,
    private readonly issueMovesService: IssueMovesService,
  ) {}

  async run(
    connection: LockedConnection,
    event: WebhookEvent,
    payload: ActivityPayload,
    executor: DatabaseExecutor,
  ): Promise<void> {
    const trigger = payload.isReplayed ? null : readTrigger(payload);
    const issueId = trigger && (await this.findIssueId(connection.id, trigger, executor));
    if (!issueId) {
      return;
    }

    // Setelah proyek terkunci, tidak ada orang yang bisa memindahkan kartu ini
    // di antara pembacaan kondisi dan perpindahannya.
    const { projectId } = connection;
    const projectStatus = await this.projectsRepository.lock(projectId, executor);
    const issue = await this.issuesRepository.findById(projectId, issueId, executor);
    if (!issue) {
      return;
    }
    const actorId = await this.findActorId(connection, payload.actorId, executor);
    const context: AutomationContext = {
      isEnabled: connection.automationEnabled,
      isProjectArchived: projectStatus === 'archived',
      isActorAllowed: actorId !== undefined,
      defaultBranch: connection.defaultBranch,
      status: issue.status,
      pullRequests: await this.linksRepository.listPullRequests(
        { issueId, connectionId: connection.id },
        executor,
      ),
      occurredAt: payload.occurredAt ? new Date(payload.occurredAt) : event.receivedAt,
      lastManualMoveAt: await this.issuesRepository.findLastManualMoveAt(issueId, executor),
    };

    const decision = decideMove(trigger, context);
    if (!decision.move || !actorId) {
      this.logger.debug(`Kartu ${issue.code} tetap: ${decision.move ? '' : decision.why}`);
      return;
    }
    const move = { projectId, actorId, source: 'github', webhookEventId: event.id } as const;
    const moved = await this.issueMovesService.apply({ ...move, ...decision, issue }, executor);

    const next = trigger.type === 'push' ? decideAfterPush(context) : undefined;
    if (next?.move) {
      await this.issueMovesService.apply({ ...move, ...next, issue: moved }, executor);
    }
  }

  private findIssueId(
    connectionId: string,
    trigger: AutomationTrigger,
    executor: DatabaseExecutor,
  ): Promise<string | undefined> {
    // Aktivitas yang ambigu tidak pernah ditautkan, jadi tidak akan ditemukan.
    return trigger.type === 'push'
      ? this.linksRepository.findIssueId(connectionId, 'branch', trigger.branch, executor)
      : this.linksRepository.findIssueId(
          connectionId,
          'pull_request',
          trigger.pullRequest,
          executor,
        );
  }

  /** Setiap orang yang bisa membuka proyek juga boleh mengubah issue di dalamnya. */
  private async findActorId(
    { workspaceId, projectId }: LockedConnection,
    githubUserId: number | null,
    executor: DatabaseExecutor,
  ): Promise<string | undefined> {
    const userId =
      githubUserId === null
        ? undefined
        : await this.identitiesRepository.findUserId(githubUserId, executor);
    if (!userId) {
      return undefined;
    }
    const people = await this.issuesRepository.listAssignees(workspaceId, projectId, executor);
    return people.find((person) => person.id === userId)?.id;
  }
}
