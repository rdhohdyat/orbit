import { Injectable } from '@nestjs/common';
import type { IssueStatus } from '@orbit/contracts';
import type { DatabaseExecutor } from '../../database/database.module.js';
import { bottomPosition } from '../issues/board-position.js';
import { IssuesRepository } from '../issues/issues.repository.js';

interface SprintMove {
  projectId: string;
  /** Urutannya dipertahankan di kolom tujuan. */
  issues: { id: string; status: IssueStatus; version: number }[];
  toStatus: 'todo' | 'backlog';
  source: 'manual' | 'sprint_start' | 'sprint_close';
  actorId: string;
  reason?: string;
}

/**
 * Memindahkan issue karena perubahan sprint. Ini satu-satunya jalur yang tidak
 * memakai aturan di `issue-transitions.ts`, karena sprint yang ditutup boleh
 * mengembalikan issue dari status apa pun ke Backlog.
 *
 * Pemanggil harus sudah mengunci proyek di transaksi yang sama.
 */
@Injectable()
export class SprintIssueMover {
  constructor(private readonly issuesRepository: IssuesRepository) {}

  async move(
    { projectId, issues, toStatus, source, actorId, reason = '' }: SprintMove,
    executor: DatabaseExecutor,
  ): Promise<void> {
    const column = await this.issuesRepository.listColumn(projectId, toStatus, null, executor);

    for (const issue of issues) {
      const position = bottomPosition(column);
      column.push({ id: issue.id, position });
      const isUpdated = await this.issuesRepository.update(
        projectId,
        issue.id,
        issue.version,
        { status: toStatus, position },
        executor,
      );
      if (!isUpdated) {
        throw new Error('Issue berubah padahal proyek terkunci');
      }
      await this.issuesRepository.addTransition(
        { issueId: issue.id, fromStatus: issue.status, toStatus, source, actorId, reason },
        executor,
      );
    }
  }
}
