'use client';

import { useMutation } from '@tanstack/react-query';
import { FormError, FormSuccess } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { apiSend } from '@/lib/api-client';

export function ResendVerification({ email }: { email: string }) {
  const resend = useMutation({
    mutationFn: () => apiSend('POST', '/api/auth/resend-verification', { email }),
  });

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full"
        disabled={resend.isPending}
        onClick={() => resend.mutate()}
      >
        {resend.isPending ? 'Mengirim…' : 'Kirim ulang email verifikasi'}
      </Button>
      {resend.isSuccess && (
        <FormSuccess>Email baru sudah dikirim. Periksa kotak masuk.</FormSuccess>
      )}
      <FormError error={resend.error} />
    </div>
  );
}
