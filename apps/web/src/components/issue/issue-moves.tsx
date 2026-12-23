'use client';

import { moveNeedsReason } from '@orbit/contracts';
import { X } from 'lucide-react';
import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { FormTextarea } from '@/components/form-field';
import { FormError } from '@/components/form-message';
import { focusIssueLink } from '@/components/issue/issue-link';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useIsMovingIssue, useMoveIssue } from '@/lib/issues';
import type { IssueMove } from '@/lib/issues';
import { ISSUE_STATUS_LABELS } from '@/lib/labels';
import { useZodForm } from '@/lib/use-zod-form';

interface IssueMoves {
  /** Memindahkan kartu, dan meminta alasan dulu jika diperlukan. */
  requestMove: (move: IssueMove) => void;
  isMoving: boolean;
}

const IssueMovesContext = createContext<IssueMoves | null>(null);

export function useIssueMoves(): IssueMoves {
  const moves = useContext(IssueMovesContext);
  if (!moves) {
    throw new Error('useIssueMoves harus dipakai di dalam IssueMovesProvider');
  }
  return moves;
}

/** Satu jalur untuk semua cara memindahkan kartu: digeser, lewat menu, dan dari panel. */
export function IssueMovesProvider({ children }: { children: ReactNode }) {
  const move = useMoveIssue();
  const isMoving = useIsMovingIssue();
  const [needsReason, setNeedsReason] = useState<IssueMove | null>(null);

  function save(next: IssueMove) {
    move.mutate(next, {
      onSettled: () => {
        // Kartu yang pindah kolom digambar ulang, sehingga fokusnya hilang.
        if (document.activeElement === document.body) {
          focusIssueLink(next.issue.code);
        }
      },
    });
  }

  function requestMove(next: IssueMove) {
    if (moveNeedsReason(next.issue.status, next.toStatus)) {
      setNeedsReason(next);
    } else {
      save(next);
    }
  }

  return (
    <IssueMovesContext value={{ requestMove, isMoving }}>
      {children}
      {needsReason && (
        <ReasonDialog
          move={needsReason}
          onCancel={() => setNeedsReason(null)}
          onSubmit={(reason) => {
            setNeedsReason(null);
            save({ ...needsReason, reason });
          }}
        />
      )}
      {move.isError && (
        <div className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-2 rounded-xl bg-background shadow-lg">
          <div className="flex-1">
            <FormError error={move.error} />
          </div>
          <Button variant="ghost" size="icon" aria-label="Tutup pesan" onClick={() => move.reset()}>
            <X aria-hidden />
          </Button>
        </div>
      )}
    </IssueMovesContext>
  );
}

const reasonSchema = z.object({
  reason: z.string().trim().min(1, 'Alasan wajib diisi.').max(500, 'Maksimal 500 karakter.'),
});

interface ReasonDialogProps {
  move: IssueMove;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
}

function ReasonDialog({ move, onCancel, onSubmit }: ReasonDialogProps) {
  const { errors, formProps } = useZodForm(reasonSchema, ({ reason }) => onSubmit(reason));

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Kembalikan {move.issue.code} ke {ISSUE_STATUS_LABELS[move.toStatus]}?
          </DialogTitle>
          <DialogDescription>Alasannya dicatat di riwayat issue.</DialogDescription>
        </DialogHeader>
        <form {...formProps} className="space-y-5">
          <FormTextarea label="Alasan" name="reason" rows={3} error={errors.reason} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="lg" onClick={onCancel} type="button">
              Batal
            </Button>
            <Button type="submit" size="lg">
              Kembalikan
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
