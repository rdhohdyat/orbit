'use client';

import { loginSchema } from '@orbit/contracts';
import type { LoginInput } from '@orbit/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { AuthHeading } from '@/components/auth/auth-heading';
import { ResendVerification } from '@/components/auth/resend-verification';
import { FormField } from '@/components/form-field';
import { FormError } from '@/components/form-message';
import { TextLink } from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { ApiRequestError, apiSend } from '@/lib/api-client';
import { takePathAfterLogin } from '@/lib/invitation-return';
import { useZodForm } from '@/lib/use-zod-form';

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const login = useMutation({
    mutationFn: (input: LoginInput) => apiSend('POST', '/api/auth/login', input),
    onSuccess: () => {
      queryClient.clear();
      router.replace(takePathAfterLogin());
    },
  });
  const { errors, formProps } = useZodForm(loginSchema, (values) => login.mutate(values));

  const needsVerification =
    login.error instanceof ApiRequestError && login.error.code === 'EMAIL_NOT_VERIFIED';

  return (
    <>
      <AuthHeading title="Masuk" />
      <form {...formProps} className="space-y-5">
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
          autoComplete="current-password"
          error={errors.password}
        />
        <FormError error={login.error} />
        {needsVerification && login.variables && (
          <ResendVerification email={login.variables.email} />
        )}
        <Button type="submit" size="lg" className="w-full" disabled={login.isPending}>
          {login.isPending ? 'Memeriksa…' : 'Masuk'}
        </Button>
      </form>
      <div className="mt-6 space-y-2 text-sm text-muted-foreground">
        <p>
          <TextLink href="/forgot-password">Lupa password?</TextLink>
        </p>
        <p>
          Belum punya akun? <TextLink href="/register">Buat akun</TextLink>
        </p>
      </div>
    </>
  );
}
