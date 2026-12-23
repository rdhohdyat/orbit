'use client';

import { Search } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { TypeBadge } from '@/components/issue/issue-badges';
import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { useIssueSearch } from '@/lib/issues';
import { ISSUE_STATUS_LABELS } from '@/lib/labels';

/** Pencarian issue di semua proyek workspace, dibuka dengan tombol atau Ctrl+K. */
export function IssueSearch() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsOpen(true);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      <Button
        variant="outline"
        size="lg"
        aria-label="Cari issue"
        aria-keyshortcuts="Control+K"
        className="text-muted-foreground"
        onClick={() => setIsOpen(true)}
      >
        <Search aria-hidden />
        <span className="hidden sm:inline">Cari issue</span>
        <kbd className="hidden rounded border bg-muted px-1.5 text-xs sm:inline">Ctrl K</kbd>
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent aria-describedby={undefined} className="top-24 translate-y-0">
          <DialogTitle>Cari issue</DialogTitle>
          <SearchForm onClose={() => setIsOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function SearchForm({ onClose }: { onClose: () => void }) {
  const workspace = useCurrentWorkspace();
  const [text, setText] = useState('');
  const search = useDelayedValue(text.trim(), 200);
  const results = useIssueSearch(workspace.id, search);

  return (
    <div className="space-y-3">
      <Input
        type="search"
        aria-label="Kode atau judul issue"
        placeholder="Kode atau judul"
        maxLength={200}
        className="h-10"
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
      />
      {search !== '' && (
        <QueryState query={results}>
          {(items) =>
            items.length > 0 ? (
              <ul aria-label="Hasil pencarian" className="max-h-80 overflow-y-auto">
                {items.map((issue) => (
                  <li key={issue.id}>
                    <Link
                      href={`/w/${workspace.id}/p/${issue.projectId}/${issue.status === 'backlog' ? 'backlog' : 'board'}?issue=${issue.code}`}
                      onClick={onClose}
                      className="flex items-center gap-3 rounded-lg p-2 text-sm outline-none hover:bg-muted focus-visible:bg-accent"
                    >
                      <TypeBadge type={issue.type} iconOnly />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{issue.title}</span>
                        <span className="block truncate text-muted-foreground">
                          {issue.code} · {issue.projectName} · {ISSUE_STATUS_LABELS[issue.status]}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Tidak ada issue yang cocok.</p>
            )
          }
        </QueryState>
      )}
    </div>
  );
}

/** Menunggu pengguna berhenti mengetik agar tidak meminta data di setiap huruf. */
function useDelayedValue(value: string, delayMs: number): string {
  const [delayed, setDelayed] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDelayed(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return delayed;
}
