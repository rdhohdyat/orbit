'use client';

import { projectStatusSchema, updateProjectSchema } from '@orbit/contracts';
import type { Project } from '@orbit/contracts';
import { FormField, FormSelect, FormTextarea } from '@/components/form-field';
import { FormError, FormSuccess } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { NativeSelectOption } from '@/components/ui/native-select';
import { useCurrentWorkspace } from '@/components/workspace/workspace-shell';
import { PROJECT_STATUS_LABELS } from '@/lib/labels';
import { useUpdateProject } from '@/lib/projects';
import { useZodForm } from '@/lib/use-zod-form';

// Mengarsipkan punya tombol sendiri karena tidak bisa dibatalkan.
const EDITABLE_STATUSES = projectStatusSchema.exclude(['archived']).options;

export function ProjectForm({ project }: { project: Project }) {
  const workspace = useCurrentWorkspace();
  const update = useUpdateProject(workspace.id, project.id);
  const { errors, formProps } = useZodForm(updateProjectSchema, (values) => update.mutate(values));

  return (
    <form {...formProps} className="space-y-5">
      <FormField
        label="Nama proyek"
        name="name"
        autoComplete="off"
        defaultValue={project.name}
        error={errors.name}
      />
      <FormTextarea
        label="Deskripsi"
        name="description"
        rows={4}
        defaultValue={project.description}
        error={errors.description}
      />
      <FormSelect label="Status" name="status" defaultValue={project.status} error={errors.status}>
        {EDITABLE_STATUSES.map((status) => (
          <NativeSelectOption key={status} value={status}>
            {PROJECT_STATUS_LABELS[status]}
          </NativeSelectOption>
        ))}
      </FormSelect>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          label="Tanggal mulai"
          name="startDate"
          type="date"
          defaultValue={project.startDate ?? ''}
          error={errors.startDate}
        />
        <FormField
          label="Tenggat"
          name="dueDate"
          type="date"
          defaultValue={project.dueDate ?? ''}
          error={errors.dueDate}
        />
      </div>
      <FormError error={update.error} />
      {update.isSuccess && <FormSuccess>Proyek sudah disimpan.</FormSuccess>}
      <Button type="submit" size="lg" disabled={update.isPending}>
        {update.isPending ? 'Menyimpan…' : 'Simpan proyek'}
      </Button>
    </form>
  );
}
