'use client';

import { canMoveIssue } from '@orbit/contracts';
import type { IssueStatus, IssueSummary } from '@orbit/contracts';
import { Plus } from 'lucide-react';
import { Fragment, useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import { CreateIssueDialog } from '@/components/issue/create-issue-dialog';
import { StatusBadge } from '@/components/issue/issue-badges';
import { IssueCard } from '@/components/issue/issue-card';
import { useIssueMoves } from '@/components/issue/issue-moves';
import { useCurrentProject } from '@/lib/current-project';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const BOARD_STATUSES = ['todo', 'in_progress', 'review', 'done'] as const;

interface IssueBoardProps {
  issues: IssueSummary[];
  canCreate: boolean;
  /** Sprint untuk issue yang dibuat dari kolom Todo. */
  newIssueSprintId: string | null;
}

export function IssueBoard({ issues, canCreate, newIssueSprintId }: IssueBoardProps) {
  const [dragged, setDragged] = useState<IssueSummary | null>(null);

  return (
    <div className="flex gap-3.5 max-md:flex-col md:overflow-x-auto md:pb-2">
      {BOARD_STATUSES.map((status) => (
        <BoardColumn
          key={status}
          status={status}
          cards={issues.filter((issue) => issue.status === status)}
          dragged={dragged}
          onDrag={setDragged}
        >
          {status === 'todo' && canCreate && (
            <CreateIssueDialog status="todo" sprintId={newIssueSprintId}>
              <Button variant="ghost" size="icon" aria-label="Tambah issue ke Todo">
                <Plus aria-hidden />
              </Button>
            </CreateIssueDialog>
          )}
        </BoardColumn>
      ))}
    </div>
  );
}

interface BoardColumnProps {
  status: IssueStatus;
  cards: IssueSummary[];
  dragged: IssueSummary | null;
  onDrag: (issue: IssueSummary | null) => void;
  /** Tombol di judul kolom. */
  children: ReactNode;
}

function BoardColumn({ status, cards, dragged, onDrag, children }: BoardColumnProps) {
  const { isReadOnly } = useCurrentProject();
  const { requestMove, isMoving } = useIssueMoves();
  /** Urutan tempat kartu akan jatuh, dihitung tanpa kartu yang sedang digeser. */
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const canDrop = dragged !== null && canMoveIssue(dragged.status, status);
  const others = cards.filter((card) => card.id !== dragged?.id);

  function handleDragOver(event: DragEvent<HTMLElement>) {
    if (canDrop) {
      // Tanpa preventDefault, browser menolak kartu dijatuhkan di sini.
      event.preventDefault();
      setDropIndex(findDropIndex(event.currentTarget, event.clientY, dragged.id));
    }
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    const isStillInside =
      event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget);
    if (!isStillInside) {
      setDropIndex(null);
    }
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDropIndex(null);
    onDrag(null);
    if (!canDrop) {
      return;
    }

    const index = findDropIndex(event.currentTarget, event.clientY, dragged.id);
    const isSamePlace = dragged.status === status && cards[index]?.id === dragged.id;
    if (!isSamePlace) {
      requestMove({
        issue: dragged,
        toStatus: status,
        beforeIssueId: others[index - 1]?.id ?? null,
        afterIssueId: others[index]?.id ?? null,
      });
    }
  }

  return (
    <section
      aria-labelledby={`column-${status}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'space-y-2.5 rounded-xl border bg-muted p-2.5 md:min-w-64 md:flex-1',
        dragged && !canDrop && 'opacity-50',
        dropIndex !== null && 'border-primary',
      )}
    >
      <div className="flex h-8 items-center gap-2 px-1">
        <h2 id={`column-${status}`} className="text-sm font-semibold">
          <StatusBadge status={status} />
        </h2>
        <span className="flex-1 text-sm text-muted-foreground">
          {cards.length}
          <span className="sr-only"> issue</span>
        </span>
        {children}
      </div>
      {cards.map((card) => (
        <Fragment key={card.id}>
          {dropIndex !== null && others[dropIndex]?.id === card.id && <DropLine />}
          <IssueCard
            issue={card}
            column={cards}
            canMove={!isReadOnly && !isMoving}
            isDragged={card.id === dragged?.id}
            onDragStart={() => onDrag(card)}
            onDragEnd={() => onDrag(null)}
          />
        </Fragment>
      ))}
      {dropIndex !== null && dropIndex >= others.length && <DropLine />}
      {cards.length === 0 && dropIndex === null && (
        <p className="px-1 py-4 text-center text-sm text-muted-foreground">Belum ada issue</p>
      )}
    </section>
  );
}

function DropLine() {
  return <div aria-hidden className="h-0.5 rounded-full bg-primary" />;
}

/** Kartu jatuh di atas kartu pertama yang titik tengahnya di bawah penunjuk. */
function findDropIndex(column: HTMLElement, pointerY: number, draggedId: string): number {
  const cards = [...column.querySelectorAll<HTMLElement>('[data-card]')].filter(
    (card) => card.dataset.card !== draggedId,
  );
  const index = cards.findIndex((card) => {
    const { top, height } = card.getBoundingClientRect();
    return pointerY < top + height / 2;
  });
  return index === -1 ? cards.length : index;
}
