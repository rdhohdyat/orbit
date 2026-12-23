'use client';

import { canDeleteIssue } from '@orbit/contracts';
import type { Issue } from '@orbit/contracts';
import { ArrowRightLeft, Link2, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { CopyButton } from '@/components/copy-button';
import { IssueDevelopment } from '@/components/github/issue-development';
import { DeleteIssue } from '@/components/issue/delete-issue';
import { StatusBadge, TypeBadge } from '@/components/issue/issue-badges';
import { IssueForm } from '@/components/issue/issue-form';
import { IssueHistory } from '@/components/issue/issue-history';
import { focusIssueLink } from '@/components/issue/issue-link';
import { MoveMenu } from '@/components/issue/move-menu';
import { useCurrentProject } from '@/lib/current-project';
import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCurrentUser } from '@/lib/current-user';
import { useHrefWith } from '@/lib/issue-url';
import { useIssue } from '@/lib/issues';

/**
 * Detail issue di sisi kanan. Bukan dialog, karena papan di sampingnya tetap
 * bisa dipakai. Di ponsel, panel memenuhi layar.
 */
export function IssuePanel({ code, number }: { code: string; number: number }) {
  const query = useIssue(number);
  const hrefWith = useHrefWith('issue');
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
    return () => focusIssueLink(code);
  }, [code]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // Menu dan dialog yang terbuka memakai Esc lebih dulu.
      if (event.key === 'Escape' && !event.defaultPrevented) {
        // Lewat tautan, agar peringatan "belum disimpan" ikut berlaku.
        closeRef.current?.click();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <aside
      ref={panelRef}
      tabIndex={-1}
      aria-label={`Detail ${code}`}
      className="fixed inset-0 z-40 overflow-y-auto bg-background outline-none lg:left-auto lg:w-[29rem] lg:border-l lg:shadow-xl"
    >
      <div className="sticky top-0 z-10 flex h-16 items-center gap-1 border-b bg-background px-5">
        <span className="flex-1 text-sm text-muted-foreground">{code}</span>
        <CopyButton
          variant="ghost"
          label="Salin tautan"
          icon={Link2}
          getText={() => window.location.href}
        />
        <Button asChild variant="ghost" size="icon">
          <Link ref={closeRef} href={hrefWith(null)} scroll={false} aria-label="Tutup detail">
            <X aria-hidden />
          </Link>
        </Button>
      </div>
      <div className="space-y-8 p-5">
        <QueryState query={query}>{(issue) => <IssueDetail issue={issue} />}</QueryState>
      </div>
    </aside>
  );
}

function IssueDetail({ issue }: { issue: Issue }) {
  const { workspace, isReadOnly } = useCurrentProject();
  const { data: user } = useCurrentUser();
  const canDelete = canDeleteIssue(workspace.role, issue.creator.id === user?.id);

  return (
    <>
      <div className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">{issue.title}</h2>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <TypeBadge type={issue.type} />
          <StatusBadge status={issue.status} />
          {!isReadOnly && (
            <MoveMenu issue={issue}>
              <Button variant="outline">
                <ArrowRightLeft aria-hidden />
                Pindahkan
              </Button>
            </MoveMenu>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Dibuat oleh {issue.creator.name}
          {issue.sprint && ` · Sprint ${issue.sprint.name}`}
        </p>
      </div>
      <Tabs defaultValue="detail">
        <TabsList aria-label="Bagian issue">
          <TabsTrigger value="detail">Detail</TabsTrigger>
          <TabsTrigger value="development">Development</TabsTrigger>
        </TabsList>
        {/* Tetap terpasang, agar isian yang belum disimpan tidak hilang. */}
        <TabsContent value="detail" forceMount className="space-y-8">
          {/* fieldset menonaktifkan semua isian sekaligus. */}
          <fieldset disabled={isReadOnly}>
            <IssueForm issue={issue} />
          </fieldset>
          <IssueHistory issueId={issue.id} />
          {canDelete && !isReadOnly && <DeleteIssue issue={issue} />}
        </TabsContent>
        <TabsContent value="development">
          <IssueDevelopment issue={issue} />
        </TabsContent>
      </Tabs>
    </>
  );
}
