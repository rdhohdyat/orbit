import type { ReactNode } from 'react';
import { OrbitLogo } from '@/components/orbit-logo';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-sidebar px-4 py-10">
      <OrbitLogo />
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 sm:p-8">{children}</div>
    </main>
  );
}
