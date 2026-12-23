'use client';

import type { Sprint } from '@orbit/contracts';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useProjectHref } from '@/lib/current-project';
import { useCloseSprint } from '@/lib/sprints';

export function CloseSprint({ sprint }: { sprint: Sprint }) {
  const router = useRouter();
  const reportHref = useProjectHref(`reports/${sprint.id}`);
  const close = useCloseSprint(sprint.id, () => router.push(reportHref));
  const [isConfirming, setIsConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const unfinishedCount = sprint.issueCount - sprint.doneCount;

  return (
    <>
      <Button
        ref={triggerRef}
        aria-label={`Tutup ${sprint.name}`}
        onClick={() => setIsConfirming(true)}
      >
        Tutup sprint
      </Button>
      {isConfirming && (
        <ConfirmDialog
          title={`Tutup ${sprint.name}?`}
          description={
            unfinishedCount > 0
              ? `${unfinishedCount} issue belum selesai dan akan kembali ke Backlog. Sprint yang ditutup tidak bisa dibuka lagi.`
              : 'Semua issue sudah selesai. Sprint yang ditutup tidak bisa dibuka lagi.'
          }
          confirmLabel="Tutup"
          triggerRef={triggerRef}
          isPending={close.isPending}
          error={close.error}
          onConfirm={() => close.mutate()}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </>
  );
}
