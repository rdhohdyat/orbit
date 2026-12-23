'use client';

import type { MyIssue } from '@orbit/contracts';
import Link from 'next/link';
import { DueDate } from '@/components/issue/due-date';
import { PriorityBadge, StatusBadge, TypeBadge } from '@/components/issue/issue-badges';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { issueHref } from '@/lib/issue-url';

/** Issue dari beberapa proyek. Setiap baris membuka panel issue di proyeknya. */
export function MyIssueList({ issues }: { issues: MyIssue[] }) {
  const workspace = useCurrentWorkspace();

  return (
    <ul className="divide-y rounded-xl border">
      {issues.map((issue) => (
        <li key={issue.id}>
          <Link
            href={issueHref(workspace.id, issue)}
            className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-sm outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex min-w-0 flex-1 basis-64 items-start gap-3">
              <span className="mt-0.5">
                <TypeBadge type={issue.type} iconOnly />
              </span>
              <span className="min-w-0">
                <span className="block font-medium">{issue.title}</span>
                <span className="block text-muted-foreground">
                  {issue.code} · {issue.projectName}
                </span>
              </span>
            </span>
            <DueDate issue={issue} />
            <PriorityBadge priority={issue.priority} iconOnly />
            <span className="sm:w-28">
              <StatusBadge status={issue.status} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
