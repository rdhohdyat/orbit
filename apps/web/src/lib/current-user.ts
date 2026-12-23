'use client';

import { currentUserSchema } from '@orbit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { ApiRequestError, apiGet, apiSend } from './api-client';

export const CURRENT_USER_KEY = ['me'];

export function useCurrentUser() {
  return useQuery({
    queryKey: CURRENT_USER_KEY,
    queryFn: () => apiGet('/api/me', currentUserSchema),
    // Belum masuk bukan gangguan sementara, jadi tidak perlu dicoba ulang.
    retry: (count, error) => !isUnauthenticated(error) && count < 2,
  });
}

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiSend('POST', '/api/auth/logout'),
    onSuccess: () => {
      // Data pengguna sebelumnya tidak boleh terlihat oleh pengguna berikutnya.
      queryClient.clear();
      router.replace('/login');
    },
  });
}

export function isUnauthenticated(error: unknown): boolean {
  return error instanceof ApiRequestError && error.status === 401;
}
