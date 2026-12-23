'use client';

import { canManageSprints } from '@orbit/contracts';
import { Columns3, List } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { IssueBoard } from '@/components/issue/issue-board';
import { IssueScreen } from '@/components/issue/issue-screen';
import { IssueTable } from '@/components/issue/issue-table';
import { ViewLink, ViewNav } from '@/components/view-link';
import { useCurrentProject } from '@/lib/current-project';
import { useHrefWith, useIssueFilters } from '@/lib/issue-url';
import { useActiveSprint } from '@/lib/sprints';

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
            <ViewNav label="Cakupan">
              <ViewLink href={sprintHref(null)} label="Semua issue" isActive={!isSprintOnly} />
              <ViewLink href={sprintHref('active')} label="Sprint aktif" isActive={isSprintOnly} />
            </ViewNav>
          )}
          <ViewNav label="Tampilan">
            <ViewLink href={viewHref(null)} icon={Columns3} label="Papan" isActive={!isList} />
            <ViewLink href={viewHref('list')} icon={List} label="Daftar" isActive={isList} />
          </ViewNav>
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
