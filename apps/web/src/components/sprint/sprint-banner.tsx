'use client';

import { CalendarDays } from 'lucide-react';
import { IssueProgress } from '@/components/issue/issue-progress';
import { SprintSignals } from '@/components/sprint/sprint-signals';
import { SprintStatusBadge } from '@/components/sprint/sprint-status-badge';
import { formatDateRange } from '@/lib/dates';
import { useActiveSprint } from '@/lib/sprints';

/** Tidak menampilkan apa pun jika proyek berjalan tanpa sprint. */
export function SprintBanner() {
  const sprint = useActiveSprint();
  if (!sprint) {
    return null;
  }

  return (
    <section
      aria-label="Sprint aktif"
      className="space-y-2 rounded-xl border bg-gradient-to-r from-sidebar-accent to-background px-5 py-4"
    >
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-lg font-semibold tracking-tight">{sprint.name}</p>
        <SprintStatusBadge status={sprint.status} />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays aria-hidden className="size-4" />
          {formatDateRange(sprint.startDate, sprint.endDate)}
        </span>
        <IssueProgress issueCount={sprint.issueCount} doneCount={sprint.doneCount} />
      </div>
      <SprintSignals />
    </section>
  );
}
