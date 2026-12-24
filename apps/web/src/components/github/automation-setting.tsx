'use client';

import { FormError } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { useUpdateConnection } from '@/lib/github';

const MOVES = [
  'Push ke branch issue: Todo ke In Progress.',
  'PR siap ditinjau atau review diminta lagi: In Progress ke Review.',
  'Peninjau meminta perubahan: Review ke In Progress.',
];

/** Kartu mengikuti aktivitas GitHub hanya jika Owner atau Admin menyalakannya. */
export function AutomationSetting({
  isEnabled,
  canChange,
}: {
  isEnabled: boolean;
  canChange: boolean;
}) {
  const update = useUpdateConnection();

  return (
    <section
      aria-labelledby="automation-heading"
      className="space-y-3 rounded-xl border px-4 py-3 text-sm"
    >
      <div className="flex items-center justify-between gap-4">
        <h3 id="automation-heading" className="font-medium">
          Otomatisasi papan: {isEnabled ? 'aktif' : 'mati'}
        </h3>
        {canChange && (
          <Button
            variant="outline"
            disabled={update.isPending}
            onClick={() => update.mutate({ isAutomationEnabled: !isEnabled })}
          >
            {isEnabled ? 'Matikan' : 'Nyalakan'}
          </Button>
        )}
      </div>
      <FormError error={update.error} />
      <p className="text-muted-foreground">
        {isEnabled ? 'Kartu berpindah sendiri saat:' : 'Jika dinyalakan, kartu berpindah saat:'}
      </p>
      <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
        {MOVES.map((move) => (
          <li key={move}>{move}</li>
        ))}
      </ul>
      <p className="text-muted-foreground">
        Hanya berlaku untuk anggota yang sudah menautkan akun GitHub. Kartu tidak pernah berpindah
        ke Done, dan perpindahan manual yang lebih baru tidak ditimpa.
      </p>
    </section>
  );
}
