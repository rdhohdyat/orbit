'use client';

import type { Sprint } from '@orbit/contracts';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useStartSprint } from '@/lib/sprints';

export function StartSprint({ sprint }: { sprint: Sprint }) {
  const start = useStartSprint(sprint.id);
  const [isConfirming, setIsConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Button
        ref={triggerRef}
        aria-label={`Mulai ${sprint.name}`}
        onClick={() => setIsConfirming(true)}
      >
        Mulai sprint
      </Button>
      {isConfirming && (
        <ConfirmDialog
          title={`Mulai ${sprint.name}?`}
          description={
            sprint.issueCount > 0
              ? `${sprint.issueCount} issue pindah dari Backlog ke Todo.`
              : 'Sprint ini belum berisi issue. Anda masih bisa menambahkannya setelah sprint dimulai.'
          }
          confirmLabel="Mulai"
          variant="default"
          triggerRef={triggerRef}
          isPending={start.isPending}
          error={start.error}
          onConfirm={() => start.mutate(undefined, { onSuccess: () => setIsConfirming(false) })}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </>
  );
}
