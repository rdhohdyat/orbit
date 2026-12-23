'use client';

import { canManageSprints, listIssuesQuerySchema } from '@orbit/contracts';
import type { IssueSummary, Sprint } from '@orbit/contracts';
import { Plus } from 'lucide-react';
import { QueryState } from '@/components/query-state';
import { SprintDialog } from '@/components/sprint/sprint-dialog';
import { SprintSection } from '@/components/sprint/sprint-section';
import { TextLink } from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { useCurrentProject, useProjectHref } from '@/lib/current-project';
import { useIssues } from '@/lib/issues';
import { useSprints } from '@/lib/sprints';

const ALL_ISSUES = listIssuesQuerySchema.parse({});

/** Sprint yang berjalan dan yang direncanakan. Sprint tertutup ada di Laporan. */
export function SprintPage() {
  const { workspace, isReadOnly } = useCurrentProject();
  const sprints = useSprints();
  const issues = useIssues(ALL_ISSUES);
  const canEdit = canManageSprints(workspace.role) && !isReadOnly;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Sprint yang sudah ditutup ada di{' '}
          <TextLink href={useProjectHref('reports')}>Laporan</TextLink>.
        </p>
        {canEdit && (
          <SprintDialog>
            <Button size="lg">
              <Plus aria-hidden />
              Buat sprint
            </Button>
          </SprintDialog>
        )}
      </div>
      <QueryState query={sprints}>
        {(sprintItems) => (
          <QueryState query={issues}>
            {(issueItems) => (
              <OpenSprints sprints={sprintItems} issues={issueItems} canEdit={canEdit} />
            )}
          </QueryState>
        )}
      </QueryState>
    </div>
  );
}

interface OpenSprintsProps {
  sprints: Sprint[];
  issues: IssueSummary[];
  canEdit: boolean;
}

function OpenSprints({ sprints, issues, canEdit }: OpenSprintsProps) {
  const active = sprints.filter((sprint) => sprint.status === 'active');
  // API mengurutkan dari yang terbaru, sedangkan rencana dibaca dari yang terdekat.
  const planned = sprints.filter((sprint) => sprint.status === 'planned').toReversed();
  const openSprints = [...active, ...planned];
  const candidates = issues.filter((issue) => issue.status === 'backlog' && !issue.sprint);

  if (openSprints.length === 0) {
    return (
      <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
        {canEdit
          ? 'Belum ada sprint. Buat sprint untuk memilih issue yang dikerjakan bersama.'
          : 'Belum ada sprint. Owner atau Admin bisa membuatnya.'}
      </p>
    );
  }
  return openSprints.map((sprint) => (
    <SprintSection
      key={sprint.id}
      sprint={sprint}
      issues={issues.filter((issue) => issue.sprint?.id === sprint.id)}
      candidates={candidates}
      canEdit={canEdit}
    />
  ));
}
