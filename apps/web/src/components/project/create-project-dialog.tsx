'use client';

import { createProjectSchema } from '@orbit/contracts';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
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
import { useCurrentWorkspace } from '@/components/workspace/workspace-shell';
import { useCreateProject } from '@/lib/projects';
import { useZodForm } from '@/lib/use-zod-form';

export function CreateProjectDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="lg">
          <Plus aria-hidden />
          Buat proyek
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Buat proyek</DialogTitle>
          <DialogDescription>Issue akan dikelompokkan di dalam proyek ini.</DialogDescription>
        </DialogHeader>
        <CreateProjectForm />
      </DialogContent>
    </Dialog>
  );
}

function CreateProjectForm() {
  const router = useRouter();
  const workspace = useCurrentWorkspace();
  const create = useCreateProject(workspace.id);
  const { errors, formProps } = useZodForm(createProjectSchema, (values) =>
    create.mutate(values, {
      onSuccess: (project) => router.push(`/w/${workspace.id}/p/${project.id}`),
    }),
  );

  return (
    <form {...formProps} className="space-y-5">
      <FormField label="Nama proyek" name="name" autoComplete="off" error={errors.name} />
      <FormField
        label="Kunci"
        name="key"
        autoComplete="off"
        maxLength={10}
        className="h-10 uppercase"
        hint="Awalan kode issue, misalnya TOK untuk TOK-42. Tidak bisa diubah nanti."
        error={errors.key}
      />
      <FormTextarea
        label="Deskripsi (opsional)"
        name="description"
        rows={3}
        error={errors.description}
      />
      <FormError error={create.error} />
      <Button type="submit" size="lg" className="w-full" disabled={create.isPending}>
        {create.isPending ? 'Membuat…' : 'Buat proyek'}
      </Button>
    </form>
  );
}
