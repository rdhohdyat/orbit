import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { FormError } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { ApiRequestError } from '@/lib/api-client';

interface QueryStateProps<T> {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}

/** Menampilkan kondisi memuat dan gagal, lalu isinya saat data tersedia. */
export function QueryState<T>({ query, children }: QueryStateProps<T>) {
  // Data lama tetap dipakai saat jaringan terganggu, tetapi tidak saat akses
  // ke data tersebut sudah dicabut.
  if (query.data !== undefined && !isAccessLost(query.error)) {
    return children(query.data);
  }
  if (query.isError) {
    return (
      <div className="max-w-sm space-y-3">
        <FormError error={query.error} />
        <Button variant="outline" disabled={query.isFetching} onClick={() => query.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  }
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Memuat…
    </p>
  );
}

export function isAccessLost(error: unknown): boolean {
  return error instanceof ApiRequestError && [401, 403, 404].includes(error.status);
}
