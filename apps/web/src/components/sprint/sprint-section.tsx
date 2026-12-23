'use client';

import type { IssueSummary, Sprint } from '@orbit/contracts';
import { X } from 'lucide-react';
import Link from 'next/link';
import { FormError } from '@/components/form-message';
import { StatusBadge } from '@/components/issue/issue-badges';
import { AddIssuesDialog } from '@/components/sprint/add-issues-dialog';
import { CloseSprint } from '@/components/sprint/close-sprint';
import { SprintDialog } from '@/components/sprint/sprint-dialog';
import { IssueProgress } from '@/components/issue/issue-progress';
import { SprintStatusBadge } from '@/components/sprint/sprint-status-badge';
import { StartSprint } from '@/components/sprint/start-sprint';
import { Button } from '@/components/ui/button';
import { useProjectHref } from '@/lib/current-project';
import { formatDateRange } from '@/lib/dates';
import { useRemoveSprintIssue } from '@/lib/sprints';

interface SprintSectionProps {
  sprint: Sprint;
  issues: IssueSummary[];
  candidates: IssueSummary[];
  canEdit: boolean;
}

export function SprintSection({ sprint, issues, candidates, canEdit }: SprintSectionProps) {
  const backlogHref = useProjectHref('backlog');
  const remove = useRemoveSprintIssue(sprint.id);
  // Setelah sprint berjalan, cakupannya hanya bisa bertambah.
  const canRemove = canEdit && sprint.status === 'planned';

  return (
    <section aria-labelledby={`sprint-${sprint.id}`} className="rounded-xl border">
      <div className="flex flex-wrap items-start gap-4 p-4">
        <div className="min-w-0 flex-1 basis-64 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 id={`sprint-${sprint.id}`} className="font-semibold">
              {sprint.name}
            </h2>
            <SprintStatusBadge status={sprint.status} />
          </div>
          {sprint.goal && <p className="text-sm">{sprint.goal}</p>}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
            {formatDateRange(sprint.startDate, sprint.endDate)}
            {sprint.status === 'active' ? (
              <IssueProgress issueCount={sprint.issueCount} doneCount={sprint.doneCount} />
            ) : (
              <span>{sprint.issueCount} issue</span>
            )}
          </div>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <SprintDialog sprint={sprint}>
              <Button variant="ghost" aria-label={`Ubah ${sprint.name}`}>
                Ubah
              </Button>
            </SprintDialog>
            <AddIssuesDialog sprint={sprint} candidates={candidates} />
            {sprint.status === 'active' ? (
              <CloseSprint sprint={sprint} />
            ) : (
              <StartSprint sprint={sprint} />
            )}
          </div>
        )}
      </div>
      {issues.length > 0 && (
        <ul className="divide-y border-t">
          {issues.map((issue) => (
            <li key={issue.id} className="flex items-center gap-3 px-4 py-2 text-sm">
              <span className="w-16 shrink-0 text-muted-foreground">{issue.code}</span>
              <Link
                href={`${backlogHref}?issue=${issue.code}`}
                className="min-w-0 flex-1 rounded-sm font-medium outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {issue.title}
              </Link>
              <StatusBadge status={issue.status} />
              {canRemove && (
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={remove.isPending}
                  aria-label={`Lepas ${issue.code} dari sprint`}
                  onClick={() => remove.mutate(issue.id)}
                >
                  <X aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {remove.isError && (
        <div className="border-t p-4">
          <FormError error={remove.error} />
        </div>
      )}
    </section>
  );
}
