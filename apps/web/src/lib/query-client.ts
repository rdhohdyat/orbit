import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiRequestError } from './api-client';
import { CURRENT_USER_KEY, isUnauthenticated } from './current-user';

export function createQueryClient(): QueryClient {
  // Sesi bisa berakhir di tengah pemakaian. Memeriksa ulang pengguna membuat
  // RequireUser mengarahkannya ke halaman masuk.
  function recheckUser(error: unknown) {
    if (isUnauthenticated(error)) {
      void queryClient.invalidateQueries({ queryKey: CURRENT_USER_KEY });
    }
  }

  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.queryKey[0] !== CURRENT_USER_KEY[0]) {
          recheckUser(error);
        }
      },
    }),
    mutationCache: new MutationCache({ onError: recheckUser }),
    defaultOptions: {
      queries: { retry: (count, error) => !isRejected(error) && count < 2 },
    },
  });
  return queryClient;
}

/** Permintaan yang ditolak akan ditolak lagi, jadi tidak perlu dicoba ulang. */
function isRejected(error: unknown): boolean {
  return error instanceof ApiRequestError && error.status >= 400 && error.status < 500;
}
