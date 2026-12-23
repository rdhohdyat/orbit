'use client';

import { ChangePasswordForm } from '@/components/account/change-password-form';
import { ProfileForm } from '@/components/account/profile-form';
import { AppHeader } from '@/components/app-header';
import { GithubAccount } from '@/components/github/github-account';
import { useCurrentUser } from '@/lib/current-user';

export function AccountSettings() {
  const { data: user } = useCurrentUser();

  if (!user) {
    return null;
  }

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-lg space-y-10 px-4 py-10">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">Akun</h1>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
        <ProfileForm user={user} />
        <GithubAccount />
        <ChangePasswordForm email={user.email} />
      </main>
    </>
  );
}
