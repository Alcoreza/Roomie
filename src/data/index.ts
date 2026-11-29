import { env } from '@/config/env';

import type { DataDevTools, Repositories } from './contracts';
import { createMockBackend } from './mock/mockBackend';

export * from './contracts';

/**
 * The single place that decides which data implementation the app uses:
 * the in-memory demo backend, or Supabase (EXPO_PUBLIC_DATA_MODE=supabase).
 */
function selectImplementation(): { repositories: Repositories; devTools: DataDevTools | null } {
  if (env.dataMode === 'supabase') {
    // Loaded only in Supabase mode, so demo builds and tests never start a Supabase client.
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { createSupabaseClient } =
      require('./supabase/client') as typeof import('./supabase/client');
    const { createSupabaseRepositories } =
      require('./supabase/repositories') as typeof import('./supabase/repositories');
    /* eslint-enable @typescript-eslint/no-require-imports */
    // env.ts has already checked both values exist when the mode is "supabase".
    const client = createSupabaseClient(env.supabaseUrl!, env.supabasePublishableKey!);
    return { repositories: createSupabaseRepositories(client), devTools: null };
  }
  const backend = createMockBackend();
  return { repositories: backend.repositories, devTools: __DEV__ ? backend.devTools : null };
}

const selected = selectImplementation();

export const repositories: Repositories = selected.repositories;
export const {
  auth: authRepository,
  rooms: roomRepository,
  expenses: expenseRepository,
  settlements: settlementRepository,
  balances: balanceRepository,
  activity: activityRepository,
  notifications: notificationRepository,
} = repositories;

/** Development-only data controls (failure simulation, reset). Null in production builds. */
export const dataDevTools: DataDevTools | null = selected.devTools;

/** True while the app runs on demo data. Screens show a small "Demo data" notice. */
export const isDemoData = env.dataMode === 'mock';
