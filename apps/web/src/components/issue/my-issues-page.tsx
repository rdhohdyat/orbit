'use client';

import { myIssuesQuerySchema } from '@orbit/contracts';
import { useSearchParams } from 'next/navigation';
import { MyIssueList } from '@/components/issue/my-issue-list';
import { QueryState } from '@/components/query-state';
import { ViewLink, ViewNav } from '@/components/view-link';
import { WorkspacePage } from '@/components/workspace/workspace-page';
import { useMyIssues } from '@/lib/dashboard';
import { useHrefWith } from '@/lib/issue-url';

export function MyIssuesPage() {
  const parsed = myIssuesQuerySchema.safeParse(Object.fromEntries(useSearchParams()));
  const view = parsed.success ? parsed.data.view : 'open';
  const issues = useMyIssues(view);
  const viewHref = useHrefWith('view');

  return (
    <WorkspacePage title="Issue saya">
      <ViewNav label="Tampilan">
        <ViewLink href={viewHref(null)} label="Belum selesai" isActive={view === 'open'} />
        <ViewLink href={viewHref('done')} label="Selesai" isActive={view === 'done'} />
      </ViewNav>
      <QueryState query={issues}>
        {(items) =>
          items.length > 0 ? (
            <MyIssueList issues={items} />
          ) : (
            <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
              {view === 'open'
                ? 'Tidak ada tugas yang menunggu Anda.'
                : 'Belum ada tugas yang Anda selesaikan.'}
            </p>
          )
        }
      </QueryState>
    </WorkspacePage>
  );
}
