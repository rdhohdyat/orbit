'use client';

import { currentUserSchema, updateProfileSchema } from '@orbit/contracts';
import type { CurrentUser, UpdateProfileInput } from '@orbit/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FormField } from '@/components/form-field';
import { FormError, FormSuccess } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { apiSendAndRead } from '@/lib/api-client';
import { CURRENT_USER_KEY } from '@/lib/current-user';
import { useZodForm } from '@/lib/use-zod-form';

export function ProfileForm({ user }: { user: CurrentUser }) {
  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: (input: UpdateProfileInput) =>
      apiSendAndRead('PATCH', '/api/me', input, currentUserSchema),
    onSuccess: (updated) => queryClient.setQueryData(CURRENT_USER_KEY, updated),
  });
  const { errors, formProps } = useZodForm(updateProfileSchema, (values) => update.mutate(values));

  return (
    <section aria-labelledby="profile-heading" className="space-y-4">
      <h2 id="profile-heading" className="font-semibold">
        Profil
      </h2>
      <form {...formProps} className="space-y-5">
        <FormField
          label="Nama"
          name="name"
          autoComplete="name"
          defaultValue={user.name}
          error={errors.name}
        />
        <FormError error={update.error} />
        {update.isSuccess && <FormSuccess>Nama sudah disimpan.</FormSuccess>}
        <Button type="submit" size="lg" disabled={update.isPending}>
          {update.isPending ? 'Menyimpan…' : 'Simpan nama'}
        </Button>
      </form>
    </section>
  );
}
