import type { RepositoryConnection } from '@orbit/contracts';

type Reason = Extract<RepositoryConnection, { access: 'denied' }>['reason'];

const MESSAGES: Record<Reason, string> = {
  account_not_linked: 'Tautkan akun GitHub Anda untuk melihatnya.',
  no_permission: 'Akun GitHub Anda belum punya izin baca. Minta akses kepada pengelola repositori.',
};

export function DeniedReason({ reason }: { reason: Reason }) {
  return (
    <div className="min-w-0 text-sm">
      <p className="font-medium">Terhubung ke repositori GitHub</p>
      <p className="text-muted-foreground">{MESSAGES[reason]}</p>
    </div>
  );
}
