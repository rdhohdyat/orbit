'use client';

import { resetPasswordSchema } from '@orbit/contracts';
import type { ResetPasswordInput } from '@orbit/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AuthHeading } from '@/components/auth/auth-heading';
import { FormField } from '@/components/form-field';
import { FormError, FormSuccess } from '@/components/form-message';
import { TextLink } from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { apiSend } from '@/lib/api-client';
import { useZodForm } from '@/lib/use-zod-form';

export function ResetPasswordForm({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const reset = useMutation({
    mutationFn: (input: ResetPasswordInput) => apiSend('POST', '/api/auth/reset-password', input),
    // Reset mengeluarkan semua perangkat, termasuk browser ini.
    onSuccess: () => queryClient.clear(),
  });
  const { errors, formProps } = useZodForm(resetPasswordSchema, (values) => reset.mutate(values));

  if (reset.isSuccess) {
    return (
      <>
        <AuthHeading title="Password baru" />
        <FormSuccess>Password sudah diganti. Semua perangkat telah dikeluarkan.</FormSuccess>
        <p className="mt-6 text-sm">
          <TextLink href="/login">Masuk dengan password baru</TextLink>
        </p>
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Password baru" />
      <form {...formProps} className="space-y-5">
        <input type="hidden" name="token" value={token} />
        <FormField
          label="Password baru"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="Minimal 8 karakter."
          error={errors.password}
        />
        <FormError error={reset.error} />
        <Button type="submit" size="lg" className="w-full" disabled={reset.isPending}>
          {reset.isPending ? 'Menyimpan…' : 'Simpan password'}
        </Button>
      </form>
      {reset.isError && (
        <p className="mt-6 text-sm">
          <TextLink href="/forgot-password">Minta tautan baru</TextLink>
        </p>
      )}
    </>
  );
}
