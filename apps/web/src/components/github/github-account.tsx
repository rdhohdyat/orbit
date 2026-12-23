'use client';

import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { GithubLinkMessage } from '@/components/github/github-link-message';
import { LinkGithubButton } from '@/components/github/link-github-button';
import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { useGithubAccount, useUnlinkGithub } from '@/lib/github';

export function GithubAccount() {
  const account = useGithubAccount();

  return (
    <section aria-labelledby="github-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="github-heading" className="font-semibold">
          GitHub
        </h2>
        <p className="text-sm text-muted-foreground">
          Orbit memakai akun ini untuk memeriksa repositori mana yang boleh Anda lihat.
        </p>
      </div>
      <QueryState query={account}>
        {({ isEnabled, login }) =>
          isEnabled ? (
            <>
              <GithubLinkMessage isLinked={login !== null} />
              {login ? <LinkedAccount login={login} /> : <LinkGithubButton />}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Integrasi GitHub belum diaktifkan di server ini.
            </p>
          )
        }
      </QueryState>
    </section>
  );
}

function LinkedAccount({ login }: { login: string }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const unlink = useUnlinkGithub(() => setIsConfirming(false));
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3">
      <p className="min-w-0 truncate text-sm font-medium">{login}</p>
      <Button ref={triggerRef} variant="outline" onClick={() => setIsConfirming(true)}>
        Putuskan
      </Button>
      {isConfirming && (
        <ConfirmDialog
          title="Putuskan akun GitHub?"
          description="Anda tidak bisa melihat data GitHub di Orbit sampai menautkannya lagi. Repositori yang sudah terhubung ke proyek tidak berubah."
          confirmLabel="Putuskan"
          triggerRef={triggerRef}
          isPending={unlink.isPending}
          error={unlink.error}
          onConfirm={() => unlink.mutate()}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </div>
  );
}
