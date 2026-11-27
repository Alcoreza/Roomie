import { env } from '@/config/env';

import type { DataDevTools, Repositories } from './contracts';
import { createMockBackend } from './mock/mockBackend';

export * from './contracts';

/**
 * The single place that decides which data implementation the app uses.
 * Mock now; an HTTP/Supabase implementation of the same contracts later.
 */
function selectImplementation(): { repositories: Repositories; devTools: DataDevTools | null } {
  if (env.dataMode === 'api') {
    // The API implementation does not exist yet. Failing loudly beats silently using mocks.
    throw new Error('EXPO_PUBLIC_DATA_MODE=api is not implemented yet. Use "mock".');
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
} = repositories;

/** Development-only data controls (failure simulation, reset). Null in production builds. */
export const dataDevTools: DataDevTools | null = selected.devTools;

/** True while the app runs on demo data. Screens show a small "Demo data" notice. */
export const isDemoData = env.dataMode === 'mock';
