'use client';

import { canManageRepositories } from '@orbit/contracts';
import type { GithubReviewItem, RepositoryConnection } from '@orbit/contracts';
import { CircleX, RefreshCw } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { AutomationSetting } from '@/components/github/automation-setting';
import { ConnectRepository } from '@/components/github/connect-repository';
import { FormError } from '@/components/form-message';
import { DeniedReason } from '@/components/github/denied-reason';
import { ExternalLink } from '@/components/github/external-link';
import { GithubLinkMessage } from '@/components/github/github-link-message';
import { LinkGithubButton } from '@/components/github/link-github-button';
import { LastSynced, SyncFailedAlert } from '@/components/github/sync-status';
import { QueryState } from '@/components/query-state';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useCurrentProject } from '@/lib/current-project';
import {
  useDisconnectRepository,
  useGithubAccount,
  useProjectGithub,
  useSyncRepository,
} from '@/lib/github';

const ACTIVITY_LABELS: Record<GithubReviewItem['type'], string> = {
  branch: 'Branch',
  commit: 'Commit',
  pull_request: 'Pull request',
};

/** Bagian GitHub di pengaturan proyek. */
export function ProjectGithub() {
  const account = useGithubAccount();

  return (
    <section aria-labelledby="project-github-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="project-github-heading" className="font-semibold">
          GitHub
        </h2>
        <p className="text-sm text-muted-foreground">
          Satu proyek terhubung ke satu repositori. Orbit hanya membaca, tidak mengubah apa pun.
        </p>
      </div>
      <QueryState query={account}>
        {({ isEnabled, login }) =>
          isEnabled ? (
            <>
              <GithubLinkMessage isLinked={login !== null} />
              <Connection isLinked={login !== null} />
            </>
          ) : (
            <Note>Integrasi GitHub belum diaktifkan di server ini.</Note>
          )
        }
      </QueryState>
    </section>
  );
}

function Connection({ isLinked }: { isLinked: boolean }) {
  const { workspace, isReadOnly } = useCurrentProject();
  const canManage = canManageRepositories(workspace.role);
  const github = useProjectGithub();

  return (
    <QueryState query={github}>
      {({ connection, isRevoked }) => {
        if (connection) {
          return <ConnectedRepository connection={connection} canManage={canManage} />;
        }
        if (!canManage || isReadOnly) {
          return (
            <Note>
              {isRevoked
                ? 'Koneksi terputus karena akses Orbit di GitHub dicabut.'
                : 'Belum terhubung ke repositori.'}
            </Note>
          );
        }
        return (
          <>
            {isRevoked && <RevokedAlert />}
            {isLinked ? (
              <ConnectRepository />
            ) : (
              <>
                <Note>Tautkan akun GitHub Anda untuk memilih repositori.</Note>
                <LinkGithubButton />
              </>
            )}
          </>
        );
      }}
    </QueryState>
  );
}

function RevokedAlert() {
  return (
    <Alert variant="destructive">
      <CircleX aria-hidden />
      <AlertDescription>
        Koneksi terputus karena akses Orbit di GitHub dicabut. Pasang lagi GitHub App di repositori,
        lalu hubungkan ulang.
      </AlertDescription>
    </Alert>
  );
}

interface ConnectedRepositoryProps {
  connection: RepositoryConnection;
  canManage: boolean;
}

function ConnectedRepository({ connection, canManage }: ConnectedRepositoryProps) {
  const { isReadOnly } = useCurrentProject();

  return (
    <>
      <div className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3">
        {connection.access === 'granted' ? (
          <div className="min-w-0 text-sm">
            <ExternalLink href={connection.url}>{connection.fullName}</ExternalLink>
            <p className="text-muted-foreground">Branch utama: {connection.defaultBranch}</p>
            <LastSynced connection={connection} />
          </div>
        ) : (
          <DeniedReason reason={connection.reason} />
        )}
        {canManage && <DisconnectButton />}
      </div>
      {connection.access === 'granted' && connection.hasSyncFailed && <SyncFailedAlert />}
      {canManage && !isReadOnly && <SyncButton />}
      <AutomationSetting
        isEnabled={connection.isAutomationEnabled}
        canChange={canManage && !isReadOnly}
      />
      {connection.access === 'granted' && connection.needsReview.length > 0 && (
        <NeedsReview items={connection.needsReview} />
      )}
      {connection.access === 'denied' && connection.reason === 'account_not_linked' && (
        <LinkGithubButton />
      )}
    </>
  );
}

/** Orbit tidak menebak issue mana yang dimaksud, jadi manusia yang memperbaikinya. */
function NeedsReview({ items }: { items: GithubReviewItem[] }) {
  return (
    <div className="space-y-3 rounded-xl border px-4 py-3 text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Perlu diperiksa</h3>
        <p className="text-muted-foreground">
          Aktivitas ini menyebut lebih dari satu issue, jadi tidak ditautkan. Untuk pull request,
          sisakan satu kode di judul dan branch.
        </p>
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.url} className="flex gap-3">
            <span className="w-24 shrink-0 text-muted-foreground">
              {ACTIVITY_LABELS[item.type]}
            </span>
            <ExternalLink href={item.url}>{item.title}</ExternalLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SyncButton() {
  const sync = useSyncRepository();
  return (
    <div className="space-y-3">
      <FormError error={sync.error} />
      <Button variant="outline" disabled={sync.isPending} onClick={() => sync.mutate()}>
        <RefreshCw aria-hidden />
        {sync.isPending ? 'Menyinkronkan…' : 'Sinkronkan ulang'}
      </Button>
    </div>
  );
}

function DisconnectButton() {
  const [isConfirming, setIsConfirming] = useState(false);
  const disconnect = useDisconnectRepository(() => setIsConfirming(false));
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Button ref={triggerRef} variant="outline" onClick={() => setIsConfirming(true)}>
        Putuskan
      </Button>
      {isConfirming && (
        <ConfirmDialog
          title="Putuskan repositori?"
          description="Data GitHub tidak tampil lagi di proyek ini. Issue dan papan tidak berubah."
          confirmLabel="Putuskan"
          triggerRef={triggerRef}
          isPending={disconnect.isPending}
          error={disconnect.error}
          onConfirm={() => disconnect.mutate()}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
