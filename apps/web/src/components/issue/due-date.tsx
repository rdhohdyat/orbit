import type { IssueSummary } from '@orbit/contracts';
import { CalendarDays } from 'lucide-react';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { formatDate, isPastDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

export function DueDate({ issue }: { issue: Pick<IssueSummary, 'dueDate' | 'status'> }) {
  const workspace = useCurrentWorkspace();
  if (!issue.dueDate) {
    return null;
  }
  const isOverdue = issue.status !== 'done' && isPastDate(issue.dueDate, workspace.timezone);

  return (
    <span className={cn('inline-flex items-center gap-1.5', isOverdue && 'text-destructive')}>
      <CalendarDays aria-hidden className="size-4 shrink-0" />
      {formatDate(issue.dueDate)}
      {isOverdue && ' · Terlambat'}
    </span>
  );
}
