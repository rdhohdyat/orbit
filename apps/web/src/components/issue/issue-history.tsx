'use client';

import { useCurrentProject } from '@/lib/current-project';
import { QueryState } from '@/components/query-state';
import { formatDateTime } from '@/lib/dates';
import { useIssueTransitions } from '@/lib/issues';
import { ISSUE_STATUS_LABELS, TRANSITION_SOURCE_LABELS } from '@/lib/labels';

export function IssueHistory({ issueId }: { issueId: string }) {
  const { workspace } = useCurrentProject();
  const transitions = useIssueTransitions(issueId);

  return (
    <section aria-labelledby="issue-history-heading" className="space-y-3 text-sm">
      <h3 id="issue-history-heading" className="font-semibold">
        Riwayat status
      </h3>
      <QueryState query={transitions}>
        {(items) =>
          items.length > 0 ? (
            <ol className="space-y-3">
              {items.map((item) => (
                <li key={item.id} className="border-l-2 pl-3">
                  <p>
                    {ISSUE_STATUS_LABELS[item.fromStatus]} → {ISSUE_STATUS_LABELS[item.toStatus]}
                  </p>
                  {TRANSITION_SOURCE_LABELS[item.source] && (
                    <p>{TRANSITION_SOURCE_LABELS[item.source]}</p>
                  )}
                  {item.reason && <p className="whitespace-pre-line">Alasan: {item.reason}</p>}
                  <p className="text-muted-foreground">
                    {item.actor.name} · {formatDateTime(item.createdAt, workspace.timezone)}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-muted-foreground">Status belum pernah berubah.</p>
          )
        }
      </QueryState>
    </section>
  );
}
