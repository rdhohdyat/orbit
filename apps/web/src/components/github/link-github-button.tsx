'use client';

import { usePathname } from 'next/navigation';
import { FormError } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { useLinkGithub } from '@/lib/github';

/** Setelah selesai di GitHub, pengguna kembali ke halaman ini. */
export function LinkGithubButton() {
  const link = useLinkGithub(usePathname());

  return (
    <div className="space-y-3">
      <FormError error={link.error} />
      <Button
        variant="outline"
        size="lg"
        disabled={link.isPending || link.isSuccess}
        onClick={() => link.mutate()}
      >
        {link.isPending || link.isSuccess ? 'Membuka GitHub…' : 'Tautkan akun GitHub'}
      </Button>
    </div>
  );
}
