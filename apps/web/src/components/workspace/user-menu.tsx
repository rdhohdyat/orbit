'use client';

import { LogOut, UserRound } from 'lucide-react';
import Link from 'next/link';
import { FormError } from '@/components/form-message';
import { Initials } from '@/components/initials';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCurrentUser, useLogout } from '@/lib/current-user';

export function UserMenu() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();

  if (!user) {
    return null;
  }

  return (
    <div className="space-y-2 border-t pt-3">
      <FormError error={logout.error} />
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Menu akun ${user.name}`}
          className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left outline-none hover:bg-sidebar-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Initials name={user.name} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{user.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width)">
          <DropdownMenuItem asChild>
            <Link href="/account">
              <UserRound aria-hidden />
              Akun
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem disabled={logout.isPending} onSelect={() => logout.mutate()}>
            <LogOut aria-hidden />
            Keluar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
