'use client';

import { githubLinkResultSchema } from '@orbit/contracts';
import type { GithubLinkResult } from '@orbit/contracts';
import { CircleX } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { FormSuccess } from '@/components/form-message';
import { Alert, AlertDescription } from '@/components/ui/alert';

const FAILURE_MESSAGES: Record<Exclude<GithubLinkResult, 'linked'>, string> = {
  taken: 'Akun GitHub itu sudah ditautkan ke akun Orbit lain.',
  cancelled: 'Penautan dibatalkan di GitHub.',
  expired: 'Penautan sudah kedaluwarsa. Coba tautkan lagi.',
  failed: 'GitHub tidak bisa menyelesaikan penautan. Coba lagi nanti.',
};

/** Hasil penautan yang dibawa GitHub kembali lewat URL. */
export function GithubLinkMessage({ isLinked }: { isLinked: boolean }) {
  const result = githubLinkResultSchema.safeParse(useSearchParams().get('github')).data;

  if (!result) {
    return null;
  }
  if (result === 'linked') {
    return isLinked && <FormSuccess>Akun GitHub sudah ditautkan.</FormSuccess>;
  }
  return (
    <Alert variant="destructive">
      <CircleX aria-hidden />
      <AlertDescription>{FAILURE_MESSAGES[result]}</AlertDescription>
    </Alert>
  );
}
