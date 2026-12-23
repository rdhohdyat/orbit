'use client';

import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/lib/current-user';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { useLeaveWorkspace } from '@/lib/members';

export function LeaveWorkspace() {
  const workspace = useCurrentWorkspace();
  const { data: user } = useCurrentUser();
  const leave = useLeaveWorkspace(workspace.id);
  const [isConfirming, setIsConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isOwner = workspace.role === 'owner';

  return (
    <section aria-labelledby="leave-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="leave-heading" className="font-semibold">
          Keluar dari workspace
        </h2>
        <p className="text-sm text-muted-foreground">
          {isOwner
            ? 'Anda adalah Owner. Jadikan anggota lain sebagai Owner sebelum keluar.'
            : 'Untuk bergabung lagi, Anda perlu undangan baru.'}
        </p>
      </div>
      {!isOwner && (
        <Button
          ref={triggerRef}
          variant="destructive"
          size="lg"
          onClick={() => setIsConfirming(true)}
        >
          Keluar dari workspace
        </Button>
      )}
      {isConfirming && user && (
        <ConfirmDialog
          title={`Keluar dari ${workspace.name}?`}
          description="Akses Anda langsung berakhir. Issue yang ditugaskan kepada Anda menjadi tanpa penanggung jawab."
          confirmLabel="Keluar"
          triggerRef={triggerRef}
          isPending={leave.isPending}
          error={leave.error}
          onConfirm={() => leave.mutate(user.id)}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </section>
  );
}
