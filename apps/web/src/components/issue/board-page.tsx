'use client';

import { canManageSprints } from '@orbit/contracts';
import { Columns3, List } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { IssueBoard } from '@/components/issue/issue-board';
import { IssueScreen } from '@/components/issue/issue-screen';
import { IssueTable } from '@/components/issue/issue-table';
import { ViewLink, ViewNav } from '@/components/view-link';
import { useCurrentProject } from '@/lib/current-project';
import { useIssueGithub } from '@/lib/github';
import { useGithubFilter, useHrefWith, useIssueFilters } from '@/lib/issue-url';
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
  const signal = useGithubFilter();
  const { data: github = [] } = useIssueGithub();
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
      {(all) => {
        const matching = new Set(
          github
            .filter((item) => signal && item.signals.includes(signal))
            .map((item) => item.issueId),
        );
        const issues = signal ? all.filter((issue) => matching.has(issue.id)) : all;
        return isList ? (
          <IssueTable issues={issues.filter((issue) => issue.status !== 'backlog')} />
        ) : (
          <IssueBoard
            issues={issues}
            canCreate={canCreate}
            newIssueSprintId={isSprintOnly ? (activeSprint?.id ?? null) : null}
          />
        );
      }}
    </IssueScreen>
  );
}
