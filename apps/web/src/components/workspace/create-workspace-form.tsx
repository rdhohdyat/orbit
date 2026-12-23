'use client';

import { createWorkspaceSchema } from '@orbit/contracts';
import { useRouter } from 'next/navigation';
import { FormField } from '@/components/form-field';
import { FormError } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { useZodForm } from '@/lib/use-zod-form';
import { useCreateWorkspace } from '@/lib/workspaces';

export function CreateWorkspaceForm() {
  const router = useRouter();
  const create = useCreateWorkspace();
  const { errors, formProps } = useZodForm(createWorkspaceSchema, (values) =>
    create.mutate(values, { onSuccess: (workspace) => router.push(`/w/${workspace.id}`) }),
  );

  return (
    <section aria-labelledby="create-workspace-heading" className="space-y-4">
      <h2 id="create-workspace-heading" className="font-semibold">
        Buat workspace
      </h2>
      <form {...formProps} className="space-y-5">
        <FormField
          label="Nama workspace"
          name="name"
          autoComplete="off"
          hint="Biasanya nama tim atau usaha Anda."
          error={errors.name}
        />
        <FormError error={create.error} />
        <Button type="submit" size="lg" disabled={create.isPending}>
          {create.isPending ? 'Membuat…' : 'Buat workspace'}
        </Button>
      </form>
    </section>
  );
}
