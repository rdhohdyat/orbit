'use client';

import { canTransferOwnership } from '@orbit/contracts';
import type { Member } from '@orbit/contracts';
import { Ellipsis } from 'lucide-react';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { ROLE_LABELS } from '@/lib/labels';
import { useChangeMember } from '@/lib/members';
import type { MemberChange } from '@/lib/members';

/** Tindakan untuk satu anggota. Semuanya meminta kepastian lebih dulu. */
export function MemberMenu({ member }: { member: Member }) {
  const workspace = useCurrentWorkspace();
  const changeMember = useChangeMember(workspace.id);
  const [selected, setSelected] = useState<MemberChange | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { userId } = member;
  const otherRole = member.role === 'admin' ? 'member' : 'admin';

  function select(change: MemberChange) {
    changeMember.reset();
    setSelected(change);
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={triggerRef} variant="ghost" size="icon" aria-label={`Kelola ${member.name}`}>
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => select({ type: 'set-role', userId, role: otherRole })}>
            Jadikan {ROLE_LABELS[otherRole]}
          </DropdownMenuItem>
          {canTransferOwnership(workspace.role) && (
            <DropdownMenuItem onSelect={() => select({ type: 'transfer-ownership', userId })}>
              Jadikan Owner
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => select({ type: 'remove', userId })}
          >
            Keluarkan
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {selected && (
        <ConfirmDialog
          {...describeChange(member, selected)}
          triggerRef={triggerRef}
          isPending={changeMember.isPending}
          error={changeMember.error}
          onConfirm={() => changeMember.mutate(selected, { onSuccess: () => setSelected(null) })}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}

function describeChange(member: Member, change: MemberChange) {
  if (change.type === 'remove') {
    return {
      title: `Keluarkan ${member.name}?`,
      description:
        'Aksesnya langsung berakhir. Issue yang ditugaskan kepadanya menjadi tanpa penanggung jawab.',
      confirmLabel: 'Keluarkan',
    };
  }
  if (change.type === 'transfer-ownership') {
    return {
      title: `Jadikan ${member.name} sebagai Owner?`,
      description: 'Peran Anda berubah menjadi Admin. Hanya Owner baru yang bisa mengembalikannya.',
      confirmLabel: 'Pindahkan kepemilikan',
    };
  }
  if (change.role === 'admin') {
    return {
      title: `Jadikan ${member.name} sebagai Admin?`,
      description: 'Admin bisa membuka semua proyek dan mengelola anggota.',
      confirmLabel: 'Jadikan Admin',
    };
  }
  return {
    title: `Jadikan ${member.name} sebagai Member?`,
    description:
      'Member hanya bisa membuka proyek yang diikuti. Issue miliknya di proyek lain menjadi tanpa penanggung jawab.',
    confirmLabel: 'Jadikan Member',
  };
}
