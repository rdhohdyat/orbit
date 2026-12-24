import type { ChecksState } from '@orbit/contracts';
import { CircleCheck, CircleDashed, CircleX, LoaderCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const STYLES: Record<ChecksState, { icon: LucideIcon; label: string; className?: string }> = {
  none: { icon: CircleDashed, label: 'Belum ada pemeriksaan' },
  failed: { icon: CircleX, label: 'Checks gagal', className: 'text-destructive' },
  running: { icon: LoaderCircle, label: 'Checks berjalan', className: 'text-amber-700' },
  passed: { icon: CircleCheck, label: 'Checks lulus', className: 'text-success' },
};

/** Selalu memakai teks, supaya artinya tidak bergantung pada warna. */
export function ChecksLabel({ state }: { state: ChecksState }) {
  const { icon: Icon, label, className } = STYLES[state];
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      <Icon aria-hidden className={cn('size-4 shrink-0', className)} />
      {label}
    </span>
  );
}
