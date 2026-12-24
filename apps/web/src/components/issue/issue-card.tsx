'use client';

import type { IssueSummary } from '@orbit/contracts';
import { Ellipsis } from 'lucide-react';
import { CardGithub } from '@/components/github/card-github';
import { Initials } from '@/components/initials';
import { DueDate } from '@/components/issue/due-date';
import { LabelBadge, PriorityBadge, TypeBadge } from '@/components/issue/issue-badges';
import { IssueLink } from '@/components/issue/issue-link';
import { MoveMenu } from '@/components/issue/move-menu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface IssueCardProps {
  issue: IssueSummary;
  column: IssueSummary[];
  canMove: boolean;
  isDragged: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
}

export function IssueCard({
  issue,
  column,
  canMove,
  isDragged,
  onDragStart,
  onDragEnd,
}: IssueCardProps) {
  return (
    <article
      data-card={issue.id}
      draggable={canMove}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', issue.code);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        'relative space-y-2.5 rounded-lg border bg-card p-3.5 text-sm shadow-xs has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50',
        canMove && 'cursor-grab active:cursor-grabbing',
        isDragged && 'opacity-50',
      )}
    >
      <div className="flex items-center gap-2 text-muted-foreground">
        <TypeBadge type={issue.type} iconOnly />
        <span className="flex-1">{issue.code}</span>
        <PriorityBadge priority={issue.priority} iconOnly />
        {canMove && (
          <MoveMenu issue={issue} column={column}>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Pindahkan ${issue.code}`}
              className="relative z-10 -my-1 -mr-1.5"
            >
              <Ellipsis aria-hidden />
            </Button>
          </MoveMenu>
        )}
      </div>
      {/* Lapisan `after` membuat seluruh kartu bisa diklik. */}
      <IssueLink
        code={issue.code}
        className="block leading-5 font-medium outline-none after:absolute after:inset-0"
      >
        {issue.title}
      </IssueLink>
      {issue.labels.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {issue.labels.map((name) => (
            <LabelBadge key={name} name={name} />
          ))}
        </div>
      )}
      <CardGithub issueId={issue.id} />
      {(issue.dueDate || issue.assignee) && (
        <div className="flex items-center justify-between gap-2 text-muted-foreground">
          <DueDate issue={issue} />
          {issue.assignee && (
            <span className="ml-auto" title={issue.assignee.name}>
              <Initials name={issue.assignee.name} className="size-6 text-[0.625rem]" />
              <span className="sr-only">Penanggung jawab {issue.assignee.name}</span>
            </span>
          )}
        </div>
      )}
    </article>
  );
}
