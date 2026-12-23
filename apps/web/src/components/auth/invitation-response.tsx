'use client';

import type { ReceivedInvitation } from '@orbit/contracts';
import Link from 'next/link';
import { AuthHeading } from '@/components/auth/auth-heading';
import { FormError, FormSuccess } from '@/components/form-message';
import { QueryState } from '@/components/query-state';
import { TextLink } from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { isUnauthenticated, useCurrentUser, useLogout } from '@/lib/current-user';
import { rememberInvitation } from '@/lib/invitation-return';
import {
  useAcceptInvitation,
  useDeclineInvitation,
  useReceivedInvitation,
} from '@/lib/invitations';
import { ROLE_LABELS } from '@/lib/labels';

export function InvitationResponse({ token }: { token: string }) {
  const invitation = useReceivedInvitation(token);

  if (invitation.isError) {
    return (
      <>
        <AuthHeading title="Undangan" />
        <QueryState query={invitation}>{() => null}</QueryState>
        <p className="mt-6 text-sm">
          <TextLink href="/">Buka Orbit</TextLink>
        </p>
      </>
    );
  }
  return (
    <QueryState query={invitation}>
      {(data) => (
        <>
          <AuthHeading
            title={`Bergabung ke ${data.workspaceName}`}
            description={`${data.inviterName} mengundang ${data.email} sebagai ${ROLE_LABELS[data.role]}.`}
          />
          <InvitationActions token={token} invitation={data} />
        </>
      )}
    </QueryState>
  );
}

interface InvitationActionsProps {
  token: string;
  invitation: ReceivedInvitation;
}

/** Pilihan yang muncul bergantung pada siapa yang sedang masuk. */
function InvitationActions({ token, invitation }: InvitationActionsProps) {
  const user = useCurrentUser();

  if (isUnauthenticated(user.error)) {
    return <SignInChoices token={token} />;
  }
  return (
    <QueryState query={user}>
      {({ email }) =>
        email === invitation.email ? (
          <AnswerButtons token={token} />
        ) : (
          <WrongAccount token={token} currentEmail={email} />
        )
      }
    </QueryState>
  );
}

function SignInChoices({ token }: { token: string }) {
  return (
    <div className="space-y-3">
      <Button asChild size="lg" className="w-full">
        <Link href="/login" onClick={() => rememberInvitation(token)}>
          Masuk
        </Link>
      </Button>
      <Button asChild variant="outline" size="lg" className="w-full">
        <Link href="/register" onClick={() => rememberInvitation(token)}>
          Buat akun
        </Link>
      </Button>
      <p className="text-sm text-muted-foreground">
        Pakai email yang diundang. Setelah masuk, Anda kembali ke undangan ini.
      </p>
    </div>
  );
}

function AnswerButtons({ token }: { token: string }) {
  const accept = useAcceptInvitation(token);
  const decline = useDeclineInvitation(token);
  // Tetap terkunci setelah diterima, sampai halaman workspace terbuka.
  const isBusy = accept.isPending || accept.isSuccess || decline.isPending;

  if (decline.isSuccess) {
    return (
      <>
        <FormSuccess>Undangan ditolak.</FormSuccess>
        <p className="mt-6 text-sm">
          <TextLink href="/">Buka Orbit</TextLink>
        </p>
      </>
    );
  }
  return (
    <div className="space-y-3">
      <FormError error={accept.error ?? decline.error} />
      <Button size="lg" className="w-full" disabled={isBusy} onClick={() => accept.mutate()}>
        {accept.isPending ? 'Bergabung…' : 'Terima undangan'}
      </Button>
      <Button
        variant="outline"
        size="lg"
        className="w-full"
        disabled={isBusy}
        onClick={() => decline.mutate()}
      >
        Tolak
      </Button>
    </div>
  );
}

function WrongAccount({ token, currentEmail }: { token: string; currentEmail: string }) {
  const logout = useLogout();

  return (
    <div className="space-y-4">
      <p className="text-sm">
        Anda sedang masuk sebagai <span className="font-medium">{currentEmail}</span>. Ganti akun
        untuk menjawab undangan ini.
      </p>
      <FormError error={logout.error} />
      <Button
        size="lg"
        className="w-full"
        disabled={logout.isPending}
        onClick={() => {
          rememberInvitation(token);
          logout.mutate();
        }}
      >
        Ganti akun
      </Button>
    </div>
  );
}
