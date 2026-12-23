'use client';

import { changePasswordSchema } from '@orbit/contracts';
import type { ChangePasswordInput } from '@orbit/contracts';
import { useMutation } from '@tanstack/react-query';
import { useRef } from 'react';
import { FormField } from '@/components/form-field';
import { FormError, FormSuccess } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { apiSend } from '@/lib/api-client';
import { useZodForm } from '@/lib/use-zod-form';

export function ChangePasswordForm({ email }: { email: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const change = useMutation({
    mutationFn: (input: ChangePasswordInput) => apiSend('POST', '/api/me/password', input),
    onSuccess: () => formRef.current?.reset(),
  });
  const { errors, formProps } = useZodForm(changePasswordSchema, (values) => change.mutate(values));

  return (
    <section aria-labelledby="password-heading" className="space-y-4">
      <h2 id="password-heading" className="font-semibold">
        Password
      </h2>
      <form {...formProps} ref={formRef} className="space-y-5">
        {/* Membantu pengelola password mengenali akun yang diubah. */}
        <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
        <FormField
          label="Password saat ini"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          error={errors.currentPassword}
        />
        <FormField
          label="Password baru"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          hint="Minimal 8 karakter. Perangkat lain akan dikeluarkan."
          error={errors.newPassword}
        />
        <FormError error={change.error} />
        {change.isSuccess && <FormSuccess>Password sudah diganti.</FormSuccess>}
        <Button type="submit" size="lg" disabled={change.isPending}>
          {change.isPending ? 'Menyimpan…' : 'Ganti password'}
        </Button>
      </form>
    </section>
  );
}
