'use client';

import { registerSchema } from '@orbit/contracts';
import type { RegisterInput } from '@orbit/contracts';
import { useMutation } from '@tanstack/react-query';
import { AuthHeading } from '@/components/auth/auth-heading';
import { ResendVerification } from '@/components/auth/resend-verification';
import { FormField } from '@/components/form-field';
import { FormError } from '@/components/form-message';
import { TextLink } from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { apiSend } from '@/lib/api-client';
import { useZodForm } from '@/lib/use-zod-form';

export function RegisterForm() {
  const register = useMutation({
    mutationFn: (input: RegisterInput) => apiSend('POST', '/api/auth/register', input),
  });
  const { errors, formProps } = useZodForm(registerSchema, (values) => register.mutate(values));

  if (register.isSuccess) {
    const { email } = register.variables;
    return (
      <>
        <AuthHeading
          title="Periksa email Anda"
          description={`Kami mengirim petunjuk ke ${email}. Buka tautannya untuk mengaktifkan akun.`}
        />
        <ResendVerification email={email} />
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Buat akun" />
      <form {...formProps} className="space-y-5">
        <FormField label="Nama" name="name" autoComplete="name" error={errors.name} />
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          error={errors.email}
        />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="Minimal 8 karakter."
          error={errors.password}
        />
        <FormError error={register.error} />
        <Button type="submit" size="lg" className="w-full" disabled={register.isPending}>
          {register.isPending ? 'Membuat akun…' : 'Buat akun'}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        Sudah punya akun? <TextLink href="/login">Masuk</TextLink>
      </p>
    </>
  );
}
