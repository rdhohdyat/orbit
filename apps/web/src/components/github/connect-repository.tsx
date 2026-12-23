'use client';

import type { AvailableRepository } from '@orbit/contracts';
import { FormError } from '@/components/form-message';
import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useAvailableRepositories, useConnectRepository } from '@/lib/github';

export function ConnectRepository() {
  const repositories = useAvailableRepositories();

  return (
    <QueryState query={repositories}>
      {(items) =>
        items.length > 0 ? (
          <ConnectForm repositories={items} />
        ) : (
          <div className="space-y-3">
            <p className="text-sm">
              Belum ada repositori yang bisa dihubungkan. Pasang GitHub App Orbit di repositori
              tempat Anda menjadi admin, lalu periksa lagi.
            </p>
            <Button
              variant="outline"
              disabled={repositories.isFetching}
              onClick={() => repositories.refetch()}
            >
              {repositories.isFetching ? 'Memeriksa…' : 'Periksa lagi'}
            </Button>
          </div>
        )
      }
    </QueryState>
  );
}

function ConnectForm({ repositories }: { repositories: AvailableRepository[] }) {
  const connect = useConnectRepository();

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const id = Number(new FormData(event.currentTarget).get('repositoryId'));
        const repository = repositories.find((item) => item.repositoryId === id);
        if (repository) {
          const { installationId, repositoryId } = repository;
          connect.mutate({ installationId, repositoryId });
        }
      }}
    >
      <FormError error={connect.error} />
      <div className="flex gap-2">
        <NativeSelect
          name="repositoryId"
          aria-label="Repositori"
          className="min-w-0 flex-1 [&>select]:h-9"
        >
          {repositories.map((repository) => (
            <NativeSelectOption key={repository.repositoryId} value={repository.repositoryId}>
              {repository.fullName}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button type="submit" variant="outline" size="lg" disabled={connect.isPending}>
          {connect.isPending ? 'Menghubungkan…' : 'Hubungkan'}
        </Button>
      </div>
    </form>
  );
}
