'use client';

import type { CreateIssueInput } from '@orbit/contracts';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { FormError } from '@/components/form-message';
import { IssueFields, issueFormSchema } from '@/components/issue/issue-fields';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useCreateIssue } from '@/lib/issues';
import { ISSUE_STATUS_LABELS } from '@/lib/labels';
import { useZodForm } from '@/lib/use-zod-form';

interface CreateIssueDialogProps {
  status: CreateIssueInput['status'];
  /** Tombol pembuka dialog. */
  children: ReactNode;
}

export function CreateIssueDialog({ status, children }: CreateIssueDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Buat issue</DialogTitle>
          <DialogDescription>Issue masuk ke {ISSUE_STATUS_LABELS[status]}.</DialogDescription>
        </DialogHeader>
        <CreateIssueForm status={status} onCreated={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function CreateIssueForm({
  status,
  onCreated,
}: {
  status: CreateIssueInput['status'];
  onCreated: () => void;
}) {
  const create = useCreateIssue();
  const { errors, formProps } = useZodForm(issueFormSchema, (values) =>
    create.mutate({ ...values, status }, { onSuccess: onCreated }),
  );

  return (
    <form {...formProps} className="space-y-5">
      <IssueFields errors={errors} />
      <FormError error={create.error} />
      <Button type="submit" size="lg" className="w-full" disabled={create.isPending}>
        {create.isPending ? 'Membuat…' : 'Buat issue'}
      </Button>
    </form>
  );
}
