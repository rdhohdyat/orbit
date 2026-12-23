import { CircleCheck, CircleX } from 'lucide-react';
import type { ReactNode } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { getErrorMessage } from '@/lib/api-client';

export function FormError({ error }: { error: unknown }) {
  if (!error) {
    return null;
  }
  return (
    <Alert variant="destructive">
      <CircleX aria-hidden />
      <AlertDescription>{getErrorMessage(error)}</AlertDescription>
    </Alert>
  );
}

export function FormSuccess({ children }: { children: ReactNode }) {
  return (
    <Alert role="status">
      <CircleCheck aria-hidden className="text-success!" />
      <AlertDescription className="text-foreground">{children}</AlertDescription>
    </Alert>
  );
}
