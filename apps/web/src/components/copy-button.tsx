'use client';

import { Check } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';

interface CopyButtonProps extends Pick<ComponentProps<typeof Button>, 'variant'> {
  label: string;
  icon: LucideIcon;
  /** Dipanggil saat diklik, karena isinya bisa berubah. */
  getText: () => string;
}

export function CopyButton({ label, icon: Icon, getText, variant }: CopyButtonProps) {
  const [isCopied, setIsCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(getText());
    setIsCopied(true);
  }

  return (
    <Button variant={variant} onClick={() => void copy()}>
      {isCopied ? <Check aria-hidden /> : <Icon aria-hidden />}
      {isCopied ? 'Tersalin' : label}
    </Button>
  );
}
