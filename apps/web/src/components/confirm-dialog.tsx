'use client';

import type { ReactNode, RefObject } from 'react';
import { FormError } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ConfirmDialogProps {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** Pakai `default` untuk tindakan yang tidak menghilangkan apa pun. */
  variant?: 'default' | 'destructive';
  /** Tombol pembuka dialog. Fokus dikembalikan ke sini saat dialog ditutup. */
  triggerRef: RefObject<HTMLButtonElement | null>;
  isPending: boolean;
  error: unknown;
  onConfirm: () => void;
  onClose: () => void;
}

/** Meminta kepastian sebelum tindakan yang berdampak besar. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  variant = 'destructive',
  triggerRef,
  isPending,
  error,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          triggerRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <FormError error={error} />
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              Batal
            </Button>
          </DialogClose>
          <Button variant={variant} size="lg" disabled={isPending} onClick={onConfirm}>
            {isPending ? 'Memproses…' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
