'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { QueryState } from '@/components/query-state';
import { IssueProgress } from '@/components/issue/issue-progress';
import { SprintStatusBadge } from '@/components/sprint/sprint-status-badge';
import { useProjectHref } from '@/lib/current-project';
import { formatDateRange } from '@/lib/dates';
import { useSprints } from '@/lib/sprints';

export function ReportList() {
  const sprints = useSprints();
  const reportsHref = useProjectHref('reports');

  return (
    <QueryState query={sprints}>
      {(items) => {
        const started = items.filter((sprint) => sprint.status !== 'planned');
        return started.length > 0 ? (
          <ul className="divide-y rounded-xl border">
            {started.map((sprint) => (
              <li key={sprint.id}>
                <Link
                  href={`${reportsHref}/${sprint.id}`}
                  className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="min-w-0 flex-1 basis-56">
                    <span className="flex flex-wrap items-center gap-2.5 text-sm font-medium">
                      {sprint.name}
                      <SprintStatusBadge status={sprint.status} />
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {formatDateRange(sprint.startDate, sprint.endDate)}
                    </span>
                  </span>
                  <IssueProgress issueCount={sprint.issueCount} doneCount={sprint.doneCount} />
                  <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
            Belum ada laporan. Laporan muncul setelah sprint pertama dimulai.
          </p>
        );
      }}
    </QueryState>
  );
}
