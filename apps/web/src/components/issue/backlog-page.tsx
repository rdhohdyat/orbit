'use client';

import { Plus } from 'lucide-react';
import { CreateIssueDialog } from '@/components/issue/create-issue-dialog';
import { IssueScreen } from '@/components/issue/issue-screen';
import { IssueTable } from '@/components/issue/issue-table';
import { useCurrentProject } from '@/lib/current-project';
import { Button } from '@/components/ui/button';

export function BacklogPage() {
  const { isReadOnly } = useCurrentProject();

  return (
    <IssueScreen
      hasStatusFilter
      toolbar={
        !isReadOnly && (
          <CreateIssueDialog status="backlog">
            <Button size="lg">
              <Plus aria-hidden />
              Buat issue
            </Button>
          </CreateIssueDialog>
        )
      }
    >
      {(issues) =>
        issues.length > 0 ? (
          <IssueTable issues={issues} />
        ) : (
          <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
            Tidak ada issue di sini. Buat issue baru atau ubah filternya.
          </p>
        )
      }
    </IssueScreen>
  );
}
