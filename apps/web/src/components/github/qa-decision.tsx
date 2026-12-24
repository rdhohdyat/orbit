'use client';

import type { Issue, IssueDevelopment } from '@orbit/contracts';
import { useState } from 'react';
import { z } from 'zod';
import { FormTextarea } from '@/components/form-field';
import { FormError } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { useCurrentProject } from '@/lib/current-project';
import { useSubmitQa } from '@/lib/github';
import { useZodForm } from '@/lib/use-zod-form';

type PendingQa = NonNullable<NonNullable<IssueDevelopment['activity']>['pendingQa']>;

/** Tampil setelah PR digabung, sampai penguji memberi keputusan untuk versi itu. */
export function QaDecision({ issue, pendingQa }: { issue: Issue; pendingQa: PendingQa }) {
  const { isReadOnly } = useCurrentProject();
  const [isReturning, setIsReturning] = useState(false);
  const qa = useSubmitQa(issue, pendingQa.testedSha);

  return (
    <section aria-labelledby="qa-heading" className="space-y-3 rounded-xl border px-4 py-3">
      <div className="space-y-1">
        <h3 id="qa-heading" className="font-semibold">
          Menunggu QA
        </h3>
        <p className="text-muted-foreground">
          PR #{pendingQa.pullRequest} sudah digabung. Uji versi{' '}
          <span className="font-mono text-xs">{pendingQa.testedSha.slice(0, 7)}</span>, lalu catat
          hasilnya.
        </p>
      </div>
      <FormError error={qa.error} />
      {!isReadOnly &&
        (isReturning ? (
          <ReturnForm
            isPending={qa.isPending}
            onCancel={() => setIsReturning(false)}
            onSubmit={(reason) => qa.mutate({ result: 'failed', reason })}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button disabled={qa.isPending} onClick={() => qa.mutate({ result: 'passed' })}>
              Lulus QA
            </Button>
            <Button variant="outline" disabled={qa.isPending} onClick={() => setIsReturning(true)}>
              Kembalikan
            </Button>
          </div>
        ))}
    </section>
  );
}

const returnSchema = z.object({
  reason: z.string().trim().min(1, 'Alasan wajib diisi.').max(500, 'Maksimal 500 karakter.'),
});

interface ReturnFormProps {
  isPending: boolean;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
}

function ReturnForm({ isPending, onCancel, onSubmit }: ReturnFormProps) {
  const { errors, formProps } = useZodForm(returnSchema, ({ reason }) => onSubmit(reason));
  return (
    <form {...formProps} className="space-y-3">
      <FormTextarea
        label="Alasan dikembalikan"
        name="reason"
        rows={3}
        autoFocus
        error={errors.reason}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isPending}>
          Kembalikan ke In Progress
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
      </div>
    </form>
  );
}
