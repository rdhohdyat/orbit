'use client';

import { githubSignalSchema, listIssuesQuerySchema } from '@orbit/contracts';
import Link from 'next/link';
import { useProjectHref } from '@/lib/current-project';
import { useIssueGithub } from '@/lib/github';
import { useGithubFilter } from '@/lib/issue-url';
import { useIssues } from '@/lib/issues';
import { GITHUB_SIGNAL_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';

const SPRINT_ISSUES = listIssuesQuerySchema.parse({ sprint: 'active' });

/**
 * Jumlah issue sprint yang perlu perhatian. Setiap angka menyaring papan ke
 * issue itu, dan mengekliknya lagi menghapus saringannya.
 */
export function SprintSignals() {
  const { data: github = [] } = useIssueGithub();
  const { data: issues = [] } = useIssues(SPRINT_ISSUES);
  const boardHref = useProjectHref('board');
  const selected = useGithubFilter();

  if (github.length === 0) {
    return null;
  }
  const sprintIds = new Set(issues.map((issue) => issue.id));
  const inSprint = github.filter((item) => sprintIds.has(item.issueId));

  return (
    <nav aria-label="Saring menurut GitHub">
      <ul className="flex flex-wrap gap-2">
        {githubSignalSchema.options.map((signal) => {
          const isSelected = selected === signal;
          const params = new URLSearchParams({ sprint: 'active' });
          if (!isSelected) {
            params.set('github', signal);
          }
          return (
            <li key={signal}>
              <Link
                href={`${boardHref}?${params}`}
                aria-current={isSelected ? 'true' : undefined}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-lg border bg-background px-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
                  isSelected && 'border-primary text-primary',
                )}
              >
                {GITHUB_SIGNAL_LABELS[signal]}
                <span className="font-semibold">
                  {inSprint.filter((item) => item.signals.includes(signal)).length}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
