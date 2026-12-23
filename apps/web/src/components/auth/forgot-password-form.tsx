'use client';

import { emailRequestSchema } from '@orbit/contracts';
import type { EmailRequestInput } from '@orbit/contracts';
import { useMutation } from '@tanstack/react-query';
import { AuthHeading } from '@/components/auth/auth-heading';
import { FormField } from '@/components/form-field';
import { FormError, FormSuccess } from '@/components/form-message';
import { TextLink } from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { apiSend } from '@/lib/api-client';
import { useZodForm } from '@/lib/use-zod-form';

export function ForgotPasswordForm() {
  const forgot = useMutation({
    mutationFn: (input: EmailRequestInput) => apiSend('POST', '/api/auth/forgot-password', input),
  });
  const { errors, formProps } = useZodForm(emailRequestSchema, (values) => forgot.mutate(values));

  return (
    <>
      <AuthHeading
        title="Lupa password"
        description="Tulis email akun Anda. Kami akan mengirim tautan untuk membuat password baru."
      />
      <form {...formProps} className="space-y-5">
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          error={errors.email}
        />
        <FormError error={forgot.error} />
        {forgot.isSuccess && (
          <FormSuccess>
            Jika {forgot.variables.email} terdaftar, tautannya sudah dikirim. Tautan berlaku 1 jam.
          </FormSuccess>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={forgot.isPending}>
          {forgot.isPending ? 'Mengirim…' : 'Kirim tautan'}
        </Button>
      </form>
      <p className="mt-6 text-sm">
        <TextLink href="/login">Kembali ke halaman masuk</TextLink>
      </p>
    </>
  );
}
