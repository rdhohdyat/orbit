'use client';

import { canManageWorkspace, updateWorkspaceSchema } from '@orbit/contracts';
import type { Workspace } from '@orbit/contracts';
import { FormField, FormSelect } from '@/components/form-field';
import { FormError, FormSuccess } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { NativeSelectOption } from '@/components/ui/native-select';
import { WorkspacePage } from '@/components/workspace/workspace-page';
import { useCurrentWorkspace } from '@/components/workspace/workspace-shell';
import { useZodForm } from '@/lib/use-zod-form';
import { useUpdateWorkspace } from '@/lib/workspaces';

export function WorkspaceSettings() {
  const workspace = useCurrentWorkspace();

  return (
    <WorkspacePage title="Pengaturan">
      {canManageWorkspace(workspace.role) ? (
        <WorkspaceForm workspace={workspace} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Hanya Owner dan Admin yang bisa mengubah pengaturan workspace.
        </p>
      )}
    </WorkspacePage>
  );
}

function WorkspaceForm({ workspace }: { workspace: Workspace }) {
  const update = useUpdateWorkspace(workspace.id);
  const { errors, formProps } = useZodForm(updateWorkspaceSchema, (values) =>
    update.mutate(values),
  );
  // Zona tersimpan ditambahkan karena daftar tiap browser bisa berbeda.
  const timezones = [
    ...new Set([workspace.timezone, ...Intl.supportedValuesOf('timeZone')]),
  ].toSorted();

  return (
    <form {...formProps} className="max-w-lg space-y-5">
      <FormField
        label="Nama workspace"
        name="name"
        autoComplete="off"
        defaultValue={workspace.name}
        error={errors.name}
      />
      <FormSelect
        label="Zona waktu"
        name="timezone"
        defaultValue={workspace.timezone}
        hint="Dipakai untuk menentukan kapan sebuah tenggat terlewat."
        error={errors.timezone}
      >
        {timezones.map((timezone) => (
          <NativeSelectOption key={timezone} value={timezone}>
            {timezone}
          </NativeSelectOption>
        ))}
      </FormSelect>
      <FormError error={update.error} />
      {update.isSuccess && <FormSuccess>Pengaturan sudah disimpan.</FormSuccess>}
      <Button type="submit" size="lg" disabled={update.isPending}>
        {update.isPending ? 'Menyimpan…' : 'Simpan pengaturan'}
      </Button>
    </form>
  );
}
