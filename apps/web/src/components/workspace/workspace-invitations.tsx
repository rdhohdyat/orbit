'use client';

import { createInvitationSchema } from '@orbit/contracts';
import type { Invitation } from '@orbit/contracts';
import { useRef } from 'react';
import { FormField, FormSelect } from '@/components/form-field';
import { FormError, FormSuccess } from '@/components/form-message';
import { QueryState } from '@/components/query-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NativeSelectOption } from '@/components/ui/native-select';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { formatDateTime, isPast } from '@/lib/dates';
import {
  useCancelInvitation,
  useCreateInvitation,
  useInvitations,
  useResendInvitation,
} from '@/lib/invitations';
import { ROLE_LABELS } from '@/lib/labels';
import { useZodForm } from '@/lib/use-zod-form';

export function WorkspaceInvitations() {
  const workspace = useCurrentWorkspace();
  const invitations = useInvitations(workspace.id);

  return (
    <section aria-labelledby="invitations-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="invitations-heading" className="font-semibold">
          Undang anggota
        </h2>
        <p className="text-sm text-muted-foreground">
          Undangan berlaku 7 hari dan hanya bisa dipakai pemilik email tujuan.
        </p>
      </div>
      <InvitationForm />
      <QueryState query={invitations}>
        {(items) => (items.length > 0 ? <PendingInvitations invitations={items} /> : null)}
      </QueryState>
    </section>
  );
}

function InvitationForm() {
  const workspace = useCurrentWorkspace();
  const create = useCreateInvitation(workspace.id);
  const formRef = useRef<HTMLFormElement>(null);
  const { errors, formProps } = useZodForm(createInvitationSchema, (values) =>
    create.mutate(values, { onSuccess: () => formRef.current?.reset() }),
  );

  return (
    <form {...formProps} ref={formRef} className="space-y-4">
      <div className="grid items-start gap-4 sm:grid-cols-[1fr_10rem_auto]">
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="off"
          error={errors.email}
        />
        <FormSelect label="Peran" name="role" defaultValue="member" error={errors.role}>
          <NativeSelectOption value="member">{ROLE_LABELS.member}</NativeSelectOption>
          <NativeSelectOption value="admin">{ROLE_LABELS.admin}</NativeSelectOption>
        </FormSelect>
        <Button type="submit" size="lg" className="h-10 sm:mt-5" disabled={create.isPending}>
          {create.isPending ? 'Mengirim…' : 'Kirim undangan'}
        </Button>
      </div>
      <FormError error={create.error} />
      {create.isSuccess && <FormSuccess>Undangan dikirim ke {create.variables.email}.</FormSuccess>}
    </form>
  );
}

function PendingInvitations({ invitations }: { invitations: Invitation[] }) {
  const workspace = useCurrentWorkspace();
  const resend = useResendInvitation(workspace.id);
  const cancel = useCancelInvitation(workspace.id);
  const isPending = resend.isPending || cancel.isPending;

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium">Menunggu jawaban</h3>
      <ul className="divide-y rounded-xl border">
        {invitations.map((invitation) => (
          <li key={invitation.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-1 basis-56">
              <p className="truncate text-sm font-medium">{invitation.email}</p>
              <p className="text-sm text-muted-foreground">
                {isPast(invitation.expiresAt) ? 'Kedaluwarsa' : 'Berlaku sampai'}{' '}
                {formatDateTime(invitation.expiresAt, workspace.timezone)}
              </p>
            </div>
            <Badge variant="secondary">{ROLE_LABELS[invitation.role]}</Badge>
            <div className="flex">
              <Button
                variant="ghost"
                disabled={isPending}
                aria-label={`Kirim ulang undangan ke ${invitation.email}`}
                onClick={() => resend.mutate(invitation.id)}
              >
                Kirim ulang
              </Button>
              <Button
                variant="ghost"
                disabled={isPending}
                aria-label={`Batalkan undangan ke ${invitation.email}`}
                onClick={() => cancel.mutate(invitation.id)}
              >
                Batalkan
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <FormError error={resend.error ?? cancel.error} />
      {resend.isSuccess && (
        <FormSuccess>Undangan baru sudah dikirim. Tautan lama tidak berlaku lagi.</FormSuccess>
      )}
    </div>
  );
}
