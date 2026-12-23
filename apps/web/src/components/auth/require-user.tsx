'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { FormError } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { isUnauthenticated, useCurrentUser } from '@/lib/current-user';

/**
 * Mengarahkan pengunjung yang belum masuk ke halaman login. Ini hanya untuk
 * kenyamanan. Pengaman datanya adalah pemeriksaan sesi di API.
 */
export function RequireUser({ children }: { children: ReactNode }) {
  const router = useRouter();
  const user = useCurrentUser();
  const mustLogin = isUnauthenticated(user.error);

  useEffect(() => {
    if (mustLogin) {
      router.replace('/login');
    }
  }, [mustLogin, router]);

  // Data lama tetap dipakai saat pemeriksaan ulang gagal karena jaringan.
  if (user.data && !mustLogin) {
    return children;
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-4 text-sm">
      {user.isError && !mustLogin ? (
        <>
          <FormError error={user.error} />
          <Button variant="outline" disabled={user.isFetching} onClick={() => user.refetch()}>
            Coba lagi
          </Button>
        </>
      ) : (
        <p role="status" className="text-center text-muted-foreground">
          Memuat…
        </p>
      )}
    </main>
  );
}
