'use client';

import type { Issue } from '@orbit/contracts';
import { useRouter } from 'next/navigation';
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
import { useHrefWith } from '@/lib/issue-url';
import { useDeleteIssue } from '@/lib/issues';

export function DeleteIssue({ issue }: { issue: Issue }) {
  const router = useRouter();
  const hrefWith = useHrefWith('issue');
  const remove = useDeleteIssue(issue);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="destructive" size="lg">
          Hapus issue
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Hapus {issue.code}?</DialogTitle>
          <DialogDescription>
            Issue hilang dari papan dan pencarian. Tindakan ini belum bisa dibatalkan.
          </DialogDescription>
        </DialogHeader>
        <FormError error={remove.error} />
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              Batal
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            size="lg"
            disabled={remove.isPending}
            onClick={() =>
              remove.mutate(undefined, {
                onSuccess: () => router.replace(hrefWith(null), { scroll: false }),
              })
            }
          >
            {remove.isPending ? 'Menghapus…' : 'Hapus'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
