'use client';

import { PanelLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { IssueSearch } from '@/components/workspace/issue-search';
import { Sidebar } from '@/components/workspace/sidebar';
import { cn } from '@/lib/utils';

interface WorkspacePageProps {
  title: string;
  /** Halaman di atas halaman ini, untuk breadcrumb. */
  parent?: { href: string; label: string };
  actions?: ReactNode;
  /** Memakai seluruh lebar layar, misalnya untuk papan. */
  isWide?: boolean;
  children: ReactNode;
}

/** Bagian atas dan isi satu halaman workspace. */
export function WorkspacePage({
  title,
  parent,
  actions,
  isWide = false,
  children,
}: WorkspacePageProps) {
  return (
    <>
      <header className="flex h-16 items-center gap-3 border-b px-4 sm:px-6">
        <MobileMenu />
        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex items-center gap-3 text-sm">
            {parent && (
              <>
                <li className="shrink-0">
                  <Link href={parent.href} className="text-muted-foreground hover:text-foreground">
                    {parent.label}
                  </Link>
                </li>
                <li aria-hidden className="text-muted-foreground">
                  /
                </li>
              </>
            )}
            <li aria-current="page" className="truncate font-medium">
              {title}
            </li>
          </ol>
        </nav>
        <IssueSearch />
        {actions}
      </header>
      <main className={cn('mx-auto space-y-6 px-4 py-6 sm:px-6 sm:py-8', !isWide && 'max-w-4xl')}>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
      </main>
    </>
  );
}

function MobileMenu() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="lg" className="lg:hidden">
          <PanelLeft aria-hidden />
          Menu
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 bg-sidebar" aria-describedby={undefined}>
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <Sidebar />
      </SheetContent>
    </Sheet>
  );
}
