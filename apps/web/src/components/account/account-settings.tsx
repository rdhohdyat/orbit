'use client';

import { ChangePasswordForm } from '@/components/account/change-password-form';
import { ProfileForm } from '@/components/account/profile-form';
import { FormError } from '@/components/form-message';
import { OrbitLogo } from '@/components/orbit-logo';
import { Button } from '@/components/ui/button';
import { useCurrentUser, useLogout } from '@/lib/current-user';

export function AccountSettings() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-dvh">
      <header className="flex h-16 items-center justify-between border-b px-4 sm:px-6">
        <OrbitLogo />
        <Button
          variant="outline"
          size="lg"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          Keluar
        </Button>
      </header>
      <main className="mx-auto max-w-lg space-y-10 px-4 py-10">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">Akun</h1>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
        <FormError error={logout.error} />
        <ProfileForm user={user} />
        <ChangePasswordForm email={user.email} />
      </main>
    </div>
  );
}
