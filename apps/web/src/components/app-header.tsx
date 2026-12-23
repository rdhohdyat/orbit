'use client';

import Link from 'next/link';
import { OrbitLogo } from '@/components/orbit-logo';
import { Button } from '@/components/ui/button';
import { useLogout } from '@/lib/current-user';

/** Bagian atas halaman yang tidak berada di dalam workspace. */
export function AppHeader() {
  const logout = useLogout();

  return (
    <header className="flex h-16 items-center justify-between border-b px-4 sm:px-6">
      <Link href="/" aria-label="Orbit, daftar workspace">
        <OrbitLogo />
      </Link>
      <div className="flex gap-2">
        <Button asChild variant="ghost" size="lg">
          <Link href="/account">Akun</Link>
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          Keluar
        </Button>
      </div>
    </header>
  );
}
