'use client';

import type { Project } from '@orbit/contracts';
import { FormError } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useCurrentWorkspace } from '@/components/workspace/workspace-shell';
import { useArchiveProject } from '@/lib/projects';

export function ArchiveProject({ project }: { project: Project }) {
  const workspace = useCurrentWorkspace();
  const archive = useArchiveProject(workspace.id, project.id);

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
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="destructive" size="lg">
            Arsipkan proyek
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Arsipkan {project.name}?</DialogTitle>
            <DialogDescription>
              Datanya tetap tersimpan, tetapi tidak bisa diubah lagi. Tindakan ini belum bisa
              dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <FormError error={archive.error} />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="lg">
                Batal
              </Button>
            </DialogClose>
            <Button
              variant="destructive"
              size="lg"
              disabled={archive.isPending}
              onClick={() => archive.mutate()}
            >
              {archive.isPending ? 'Mengarsipkan…' : 'Arsipkan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
