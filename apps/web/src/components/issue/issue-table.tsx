'use client';

import type { IssueSummary } from '@orbit/contracts';
import { ArrowRightLeft } from 'lucide-react';
import { DueDate } from '@/components/issue/due-date';
import { PriorityBadge, StatusBadge, TypeBadge } from '@/components/issue/issue-badges';
import { IssueLink } from '@/components/issue/issue-link';
import { MoveMenu } from '@/components/issue/move-menu';
import { useCurrentProject } from '@/lib/current-project';
import { Button } from '@/components/ui/button';

export function IssueTable({ issues }: { issues: IssueSummary[] }) {
  const { isReadOnly } = useCurrentProject();

  return (
    <div className="@container overflow-x-auto rounded-xl border">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-muted text-muted-foreground">
          <tr className="*:px-3 *:py-2.5 *:font-medium">
            <th scope="col">Kode</th>
            <th scope="col" className="w-full">
              Judul
            </th>
            <th scope="col" className="hidden @3xl:table-cell">
              Jenis
            </th>
            <th scope="col" className="hidden @lg:table-cell">
              Prioritas
            </th>
            <th scope="col" className="hidden @3xl:table-cell">
              Penanggung jawab
            </th>
            <th scope="col" className="hidden @4xl:table-cell">
              Tenggat
            </th>
            <th scope="col">Status</th>
            {!isReadOnly && (
              <th scope="col">
                <span className="sr-only">Tindakan</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y">
          {issues.map((issue) => (
            <tr key={issue.id} className="whitespace-nowrap *:px-3 *:py-2 hover:bg-muted/60">
              <td className="text-muted-foreground">{issue.code}</td>
              <td className="whitespace-normal">
                <IssueLink
                  code={issue.code}
                  className="rounded-sm font-medium outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {issue.title}
                </IssueLink>
                {issue.sprint && (
                  <span className="block text-muted-foreground">{issue.sprint.name}</span>
                )}
              </td>
              <td className="hidden @3xl:table-cell">
                <TypeBadge type={issue.type} />
              </td>
              <td className="hidden @lg:table-cell">
                <PriorityBadge priority={issue.priority} />
              </td>
              <td className="hidden @3xl:table-cell">
                {issue.assignee?.name ?? <span className="text-muted-foreground">Belum ada</span>}
              </td>
              <td className="hidden @4xl:table-cell">
                <DueDate issue={issue} />
              </td>
              <td>
                <StatusBadge status={issue.status} />
              </td>
              {!isReadOnly && (
                <td>
                  <MoveMenu issue={issue}>
                    <Button variant="ghost" size="icon" aria-label={`Pindahkan ${issue.code}`}>
                      <ArrowRightLeft aria-hidden />
                    </Button>
                  </MoveMenu>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
