'use client';

import type { Project } from '@orbit/contracts';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { useArchiveProject } from '@/lib/projects';

export function ArchiveProject({ project }: { project: Project }) {
  const workspace = useCurrentWorkspace();
  const archive = useArchiveProject(workspace.id, project.id);
  const [isConfirming, setIsConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <section aria-labelledby="archive-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="archive-heading" className="font-semibold">
          Arsipkan proyek
        </h2>
        <p className="text-sm text-muted-foreground">
          Proyek hilang dari daftar utama dan hanya bisa dibaca.
        </p>
      </div>
      <Button
        ref={triggerRef}
        variant="destructive"
        size="lg"
        onClick={() => setIsConfirming(true)}
      >
        Arsipkan proyek
      </Button>
      {isConfirming && (
        <ConfirmDialog
          title={`Arsipkan ${project.name}?`}
          description="Datanya tetap tersimpan, tetapi tidak bisa diubah lagi. Tindakan ini belum bisa dibatalkan."
          confirmLabel="Arsipkan"
          triggerRef={triggerRef}
          isPending={archive.isPending}
          error={archive.error}
          onConfirm={() => archive.mutate()}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </section>
  );
}
