'use client';

import type { IssueSummary, Sprint } from '@orbit/contracts';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { FormError } from '@/components/form-message';
import { PriorityBadge } from '@/components/issue/issue-badges';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useAddSprintIssues } from '@/lib/sprints';

interface AddIssuesDialogProps {
  sprint: Sprint;
  /** Issue Backlog yang belum masuk sprint mana pun. */
  candidates: IssueSummary[];
}

export function AddIssuesDialog({ sprint, candidates }: AddIssuesDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" aria-label={`Tambah issue ke ${sprint.name}`}>
          <Plus aria-hidden />
          Tambah issue
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tambah issue ke {sprint.name}</DialogTitle>
          <DialogDescription>
            {sprint.status === 'active'
              ? 'Issue langsung pindah ke Todo dan dicatat sebagai tambahan.'
              : 'Issue tetap di Backlog sampai sprint dimulai.'}
          </DialogDescription>
        </DialogHeader>
        {candidates.length > 0 ? (
          <AddIssuesForm
            sprintId={sprint.id}
            candidates={candidates}
            onAdded={() => setIsOpen(false)}
          />
        ) : (
          <p className="text-sm">
            Tidak ada issue yang bisa dipilih. Buat issue baru di Backlog lebih dulu.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface AddIssuesFormProps {
  sprintId: string;
  candidates: IssueSummary[];
  onAdded: () => void;
}

function AddIssuesForm({ sprintId, candidates, onAdded }: AddIssuesFormProps) {
  const add = useAddSprintIssues(sprintId);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  function toggle(issueId: string, isSelected: boolean) {
    setSelectedIds((ids) => (isSelected ? [...ids, issueId] : ids.filter((id) => id !== issueId)));
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate(selectedIds, { onSuccess: onAdded });
      }}
    >
      <ul className="max-h-80 divide-y overflow-y-auto rounded-lg border">
        {candidates.map((issue) => (
          <li key={issue.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted/60">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={selectedIds.includes(issue.id)}
                onChange={(event) => toggle(issue.id, event.currentTarget.checked)}
              />
              <span className="shrink-0 text-muted-foreground">{issue.code}</span>
              <span className="min-w-0 flex-1">{issue.title}</span>
              <PriorityBadge priority={issue.priority} iconOnly />
            </label>
          </li>
        ))}
      </ul>
      <FormError error={add.error} />
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={selectedIds.length === 0 || add.isPending}
      >
        {add.isPending ? 'Menambahkan…' : `Tambahkan ${selectedIds.length} issue`}
      </Button>
    </form>
  );
}
