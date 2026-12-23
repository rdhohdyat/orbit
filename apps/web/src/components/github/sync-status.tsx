'use client';

import type { RepositoryConnection } from '@orbit/contracts';
import { CircleX } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useCurrentProject } from '@/lib/current-project';
import { formatDateTime } from '@/lib/dates';

type GrantedConnection = Extract<RepositoryConnection, { access: 'granted' }>;

export function LastSynced({ connection }: { connection: GrantedConnection }) {
  const { workspace } = useCurrentProject();
  return (
    <p className="text-muted-foreground">
      {connection.lastSyncedAt
        ? `Disinkronkan ${formatDateTime(connection.lastSyncedAt, workspace.timezone)}`
        : 'Belum pernah disinkronkan'}
    </p>
  );
}

export function SyncFailedAlert({ hint }: { hint?: string }) {
  return (
    <Alert variant="destructive">
      <CircleX aria-hidden />
      <AlertDescription>
        Sinkronisasi terakhir gagal, jadi datanya mungkin belum terbaru. {hint}
      </AlertDescription>
    </Alert>
  );
}
