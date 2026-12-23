'use client';

import { getNextStatuses } from '@orbit/contracts';
import type { IssueSummary } from '@orbit/contracts';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { StatusBadge } from '@/components/issue/issue-badges';
import { useIssueMoves } from '@/components/issue/issue-moves';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface MoveMenuProps {
  issue: IssueSummary;
  /** Kartu sekolom dari atas ke bawah. Jika diisi, menu juga bisa mengubah urutan. */
  column?: IssueSummary[];
  /** Tombol pembuka menu. */
  children: ReactNode;
}

/** Cara memindahkan kartu tanpa menggeser, termasuk dengan keyboard. */
export function MoveMenu({ issue, column = [], children }: MoveMenuProps) {
  const { requestMove, isMoving } = useIssueMoves();
  const waitingFor = issue.sprint?.status === 'planned' ? issue.sprint.name : null;
  const index = column.findIndex((card) => card.id === issue.id);
  const above = column[index - 1];
  const below = index === -1 ? undefined : column[index + 1];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={isMoving}>
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Pindahkan ke</DropdownMenuLabel>
        {waitingFor ? (
          <DropdownMenuItem disabled>Menunggu {waitingFor} dimulai</DropdownMenuItem>
        ) : (
          getNextStatuses(issue.status).map((status) => (
            <DropdownMenuItem
              key={status}
              onSelect={() => requestMove({ issue, toStatus: status })}
            >
              <StatusBadge status={status} />
            </DropdownMenuItem>
          ))
        )}
        {(above || below) && <DropdownMenuSeparator />}
        {above && (
          <DropdownMenuItem
            onSelect={() =>
              requestMove({
                issue,
                toStatus: issue.status,
                beforeIssueId: column[index - 2]?.id ?? null,
                afterIssueId: above.id,
              })
            }
          >
            <ArrowUp aria-hidden />
            Naikkan
          </DropdownMenuItem>
        )}
        {below && (
          <DropdownMenuItem
            onSelect={() =>
              requestMove({
                issue,
                toStatus: issue.status,
                beforeIssueId: below.id,
                afterIssueId: column[index + 2]?.id ?? null,
              })
            }
          >
            <ArrowDown aria-hidden />
            Turunkan
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
