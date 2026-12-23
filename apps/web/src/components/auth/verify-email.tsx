'use client';

import { useMutation } from '@tanstack/react-query';
import { AuthHeading } from '@/components/auth/auth-heading';
import { FormError, FormSuccess } from '@/components/form-message';
import { TextLink } from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { apiSend } from '@/lib/api-client';

/**
 * Memakai tombol, bukan langsung memverifikasi saat halaman dibuka. Pemindai
 * email sering membuka tautan lebih dulu dan bisa menghabiskan token.
 */
export function VerifyEmail({ token }: { token: string }) {
  const verify = useMutation({
    mutationFn: () => apiSend('POST', '/api/auth/verify-email', { token }),
  });

  if (verify.isSuccess) {
    return (
      <>
        <AuthHeading title="Verifikasi email" />
        <FormSuccess>Email Anda sudah terverifikasi.</FormSuccess>
        <p className="mt-6 text-sm">
          <TextLink href="/login">Masuk ke Orbit</TextLink>
        </p>
      </>
    );
  }

  return (
    <>
      <AuthHeading
        title="Verifikasi email"
        description="Satu langkah lagi untuk mengaktifkan akun."
      />
      <div className="space-y-5">
        <FormError error={verify.error} />
        <Button
          size="lg"
          className="w-full"
          disabled={verify.isPending}
          onClick={() => verify.mutate()}
        >
          {verify.isPending ? 'Memverifikasi…' : 'Verifikasi email'}
        </Button>
      </div>
      {verify.isError && (
        <p className="mt-6 text-sm text-muted-foreground">
          Untuk meminta tautan baru, <TextLink href="/login">masuk</TextLink> dengan email dan
          password Anda.
        </p>
      )}
    </>
  );
}
