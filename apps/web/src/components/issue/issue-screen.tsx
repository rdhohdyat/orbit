'use client';

import type { IssueSummary, ListIssuesQuery } from '@orbit/contracts';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { IssueFilters } from '@/components/issue/issue-filters';
import { IssueMovesProvider } from '@/components/issue/issue-moves';
import { IssuePanel } from '@/components/issue/issue-panel';
import { useCurrentProject } from '@/lib/current-project';
import { QueryState } from '@/components/query-state';
import { useIssueFilters } from '@/lib/issue-url';
import { useIssues } from '@/lib/issues';
import { cn } from '@/lib/utils';

interface IssueScreenProps {
  hasStatusFilter: boolean;
  /** Tombol tambahan di samping filter. */
  toolbar?: ReactNode;
  children: (issues: IssueSummary[]) => ReactNode;
}

/** Bagian yang sama untuk Backlog dan Board: filter, data issue, dan panel detail. */
export function IssueScreen({ hasStatusFilter, toolbar, children }: IssueScreenProps) {
  const { filters, setFilters } = useIssueFilters();
  const query: ListIssuesQuery = hasStatusFilter
    ? { ...filters, sprint: undefined }
    : { ...filters, status: undefined };
  const issues = useIssues(query);
  const openIssue = useOpenIssue();

  return (
    <IssueMovesProvider>
      <div className={cn('space-y-4', openIssue && 'lg:pr-[27.5rem]')}>
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1 basis-72">
            <IssueFilters filters={query} onChange={setFilters} hasStatus={hasStatusFilter} />
          </div>
          {toolbar}
        </div>
        <QueryState query={issues}>{children}</QueryState>
      </div>
      {openIssue && <IssuePanel key={openIssue.code} {...openIssue} />}
    </IssueMovesProvider>
  );
}

/** Membaca `?issue=TOK-42`. Kode dari proyek lain diabaikan. */
function useOpenIssue(): { code: string; number: number } | null {
  const { project } = useCurrentProject();
  const code = useSearchParams().get('issue')?.toUpperCase();
  const number = code?.match(/^([A-Z0-9]+)-([1-9]\d{0,8})$/);
  return code && number?.[1] === project.key ? { code, number: Number(number[2]) } : null;
}
