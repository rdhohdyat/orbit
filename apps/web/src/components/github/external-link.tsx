import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ExternalLinkProps {
  href: string;
  className?: string;
  children: ReactNode;
}

/** Membuka tab baru, sehingga posisi papan di Orbit tidak hilang. */
export function ExternalLink({ href, className, children }: ExternalLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(
        'block min-w-0 truncate rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      {children}
    </a>
  );
}
