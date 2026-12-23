'use client';

import { sprintInputSchema } from '@orbit/contracts';
import type { Sprint } from '@orbit/contracts';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { FormField, FormTextarea } from '@/components/form-field';
import { FormError } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useSaveSprint } from '@/lib/sprints';
import { useZodForm } from '@/lib/use-zod-form';

interface SprintDialogProps {
  /** Kosong berarti membuat sprint baru. */
  sprint?: Sprint;
  /** Tombol pembuka dialog. */
  children: ReactNode;
}

export function SprintDialog({ sprint, children }: SprintDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{sprint ? 'Ubah sprint' : 'Buat sprint'}</DialogTitle>
          <DialogDescription>
            Sprint adalah periode kerja dengan daftar issue yang dipilih tim.
          </DialogDescription>
        </DialogHeader>
        <SprintForm sprint={sprint} onSaved={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function SprintForm({ sprint, onSaved }: { sprint?: Sprint; onSaved: () => void }) {
  const save = useSaveSprint(sprint?.id);
  const { errors, formProps } = useZodForm(sprintInputSchema, (values) =>
    save.mutate(values, { onSuccess: onSaved }),
  );

  return (
    <form {...formProps} className="space-y-5">
      <FormField
        label="Nama sprint"
        name="name"
        autoComplete="off"
        defaultValue={sprint?.name}
        error={errors.name}
      />
      <FormTextarea
        label="Tujuan (opsional)"
        name="goal"
        rows={2}
        defaultValue={sprint?.goal}
        error={errors.goal}
      />
      <div className="grid grid-cols-2 items-start gap-4">
        <FormField
          label="Mulai"
          name="startDate"
          type="date"
          defaultValue={sprint?.startDate}
          error={errors.startDate}
        />
        <FormField
          label="Selesai"
          name="endDate"
          type="date"
          defaultValue={sprint?.endDate}
          error={errors.endDate}
        />
      </div>
      <FormError error={save.error} />
      <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
        {save.isPending ? 'Menyimpan…' : 'Simpan sprint'}
      </Button>
    </form>
  );
}
