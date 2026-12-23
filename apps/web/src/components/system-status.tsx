'use client';

import { healthResponseSchema } from '@orbit/contracts';
import { useQuery } from '@tanstack/react-query';
import { CircleCheck, CircleX, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiRequestError, apiGet } from '@/lib/api-client';

export function SystemStatus() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => apiGet('/api/health', healthResponseSchema),
    refetchInterval: 10_000,
    retry: false,
  });

  if (health.isPending) {
    return (
      <p role="status" className="flex items-center gap-2 text-muted-foreground">
        <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
        Memeriksa sistem…
      </p>
    );
  }

  if (health.isError) {
    const message =
      health.error instanceof ApiRequestError
        ? health.error.message
        : 'Jawaban API tidak sesuai kontrak.';

    return (
      <div role="alert" className="space-y-4">
        <p className="flex items-center gap-2 font-medium text-destructive">
          <CircleX aria-hidden className="size-4" />
          {message}
        </p>
        <p className="text-muted-foreground">
          Pastikan API dan PostgreSQL sudah berjalan, lalu periksa lagi.
        </p>
        <Button variant="outline" disabled={health.isFetching} onClick={() => health.refetch()}>
          Periksa lagi
        </Button>
      </div>
    );
  }

  return (
    <ul role="status" className="space-y-2">
      {['API berjalan', 'Database terhubung'].map((label) => (
        <li key={label} className="flex items-center gap-2">
          <CircleCheck aria-hidden className="size-4 text-success" />
          {label}
        </li>
      ))}
    </ul>
  );
}
