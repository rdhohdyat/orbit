'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useHrefWith } from '@/lib/issue-url';

/** Membuka issue di panel kanan. Tautannya bisa disalin seperti tautan biasa. */
export function IssueLink({
  code,
  className,
  children,
}: {
  code: string;
  className?: string;
  children: ReactNode;
}) {
  const hrefWith = useHrefWith('issue');
  return (
    <Link
      href={hrefWith(code)}
      scroll={false}
      draggable={false}
      data-issue-link={code}
      className={className}
    >
      {children}
    </Link>
  );
}

/** Mengembalikan fokus ke kartu atau baris issue, tanpa menggeser halaman. */
export function focusIssueLink(code: string): void {
  document
    .querySelector<HTMLElement>(`[data-issue-link="${CSS.escape(code)}"]`)
    ?.focus({ preventScroll: true });
}
