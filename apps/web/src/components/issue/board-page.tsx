'use client';

import { canManageSprints } from '@orbit/contracts';
import { Columns3, List } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { IssueBoard } from '@/components/issue/issue-board';
import { IssueScreen } from '@/components/issue/issue-screen';
import { IssueTable } from '@/components/issue/issue-table';
import { useCurrentProject } from '@/lib/current-project';
import { useHrefWith, useIssueFilters } from '@/lib/issue-url';
import { useActiveSprint } from '@/lib/sprints';
import { cn } from '@/lib/utils';

export function BoardPage() {
  const { workspace, isReadOnly } = useCurrentProject();
  const activeSprint = useActiveSprint();
  const isSprintOnly = useIssueFilters().filters.sprint === 'active';
  // Issue baru di papan sprint menambah cakupan, jadi hanya untuk pengelola.
  const canCreate =
    !isReadOnly &&
    (!isSprintOnly || (activeSprint !== undefined && canManageSprints(workspace.role)));
  const isList = useSearchParams().get('view') === 'list';
  const viewHref = useHrefWith('view');
  const sprintHref = useHrefWith('sprint');

  return (
    <IssueScreen
      hasStatusFilter={false}
      toolbar={
        <>
          {(activeSprint || isSprintOnly) && (
            <nav aria-label="Cakupan" className="flex rounded-lg border bg-muted p-0.5">
              <ViewLink href={sprintHref(null)} label="Semua issue" isActive={!isSprintOnly} />
              <ViewLink href={sprintHref('active')} label="Sprint aktif" isActive={isSprintOnly} />
            </nav>
          )}
          <nav aria-label="Tampilan" className="flex rounded-lg border bg-muted p-0.5">
            <ViewLink href={viewHref(null)} icon={Columns3} label="Papan" isActive={!isList} />
            <ViewLink href={viewHref('list')} icon={List} label="Daftar" isActive={isList} />
          </nav>
        </>
      }
    >
      {(issues) =>
        isList ? (
          <IssueTable issues={issues.filter((issue) => issue.status !== 'backlog')} />
        ) : (
          <IssueBoard
            issues={issues}
            canCreate={canCreate}
            newIssueSprintId={isSprintOnly ? (activeSprint?.id ?? null) : null}
          />
        )
      }
    </IssueScreen>
  );
}

interface ViewLinkProps {
  href: string;
  icon?: LucideIcon;
  label: string;
  isActive: boolean;
}

function ViewLink({ href, icon: Icon, label, isActive }: ViewLinkProps) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={isActive ? 'true' : undefined}
      className={cn(
        'flex h-8 items-center gap-2 rounded-md px-2.5 text-sm font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        isActive && 'bg-background text-foreground shadow-xs',
      )}
    >
      {Icon && <Icon aria-hidden className="size-4" />}
      {label}
    </Link>
  );
}
