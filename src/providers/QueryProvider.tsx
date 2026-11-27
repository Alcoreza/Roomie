import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import { isRepositoryError } from '@/data';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Retry only transient network failures, and only briefly.
        retry: (failureCount, error) =>
          isRepositoryError(error) && error.code === 'network' && failureCount < 1,
      },
      mutations: {
        // Never retry writes automatically; idempotency keys protect manual retries.
        retry: false,
      },
    },
  });
}

/** Refetch stale data when the app returns to the foreground. */
function useAppFocusRefetch() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (status: AppStateStatus) => {
      focusManager.setFocused(status === 'active');
    });
    return () => sub.remove();
  }, []);
}

export function QueryProvider({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const [queryClient] = useState(() => client ?? createQueryClient());
  useAppFocusRefetch();
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
