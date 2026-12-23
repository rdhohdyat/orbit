import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Pilihan tampilan yang tersimpan di URL. Isinya beberapa `ViewLink`. */
export function ViewNav({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="flex w-fit rounded-lg border bg-muted p-0.5">
      {children}
    </nav>
  );
}

interface ViewLinkProps {
  href: string;
  icon?: LucideIcon;
  label: string;
  isActive: boolean;
}

export function ViewLink({ href, icon: Icon, label, isActive }: ViewLinkProps) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={isActive ? 'true' : undefined}
      className={cn(
        'flex h-8 items-center gap-2 rounded-md px-2.5 text-sm font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        isActive && 'bg-background text-foreground shadow-xs',
      )}
    >
      {Icon && <Icon aria-hidden className="size-4" />}
      {label}
    </Link>
  );
}
