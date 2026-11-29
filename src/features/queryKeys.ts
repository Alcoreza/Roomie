import type { QueryClient } from '@tanstack/react-query';

import type { ID } from '@/domain/models';

/** Query keys, grouped per feature (FRONTEND_ARCHITECTURE.md §9). */
export const roomKeys = {
  mine: (userId: ID) => ['users', userId, 'rooms'] as const,
  detail: (roomId: ID) => ['rooms', roomId, 'detail'] as const,
  members: (roomId: ID) => ['rooms', roomId, 'members'] as const,
  invite: (roomId: ID) => ['rooms', roomId, 'invite'] as const,
  preview: (code: string) => ['invites', code] as const,
};

export const expenseKeys = {
  all: (roomId: ID) => ['rooms', roomId, 'expenses'] as const,
  detail: (roomId: ID, expenseId: ID) => ['rooms', roomId, 'expenses', expenseId] as const,
  latestMeralco: (roomId: ID) => ['rooms', roomId, 'expenses', 'latest-meralco'] as const,
};

export const settlementKeys = {
  all: (roomId: ID) => ['rooms', roomId, 'settlements'] as const,
};

export const balanceKeys = {
  room: (roomId: ID) => ['rooms', roomId, 'balances'] as const,
};

export const activityKeys = {
  room: (roomId: ID) => ['rooms', roomId, 'activity'] as const,
};

export const notificationKeys = {
  settings: (userId: ID) => ['users', userId, 'notification-settings'] as const,
  /** Under the room prefix, so pull-to-refresh on a room refetches it too. */
  cooldowns: (roomId: ID) => ['rooms', roomId, 'reminder-cooldowns'] as const,
};

/**
 * After any ledger write (expense or settlement created/voided) refresh everything derived
 * from the ledger. `expenseKeys.all` is a prefix, so it also covers details and latest Meralco.
 */
export async function invalidateLedger(queryClient: QueryClient, roomId: ID): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: expenseKeys.all(roomId) }),
    queryClient.invalidateQueries({ queryKey: settlementKeys.all(roomId) }),
    queryClient.invalidateQueries({ queryKey: balanceKeys.room(roomId) }),
    queryClient.invalidateQueries({ queryKey: activityKeys.room(roomId) }),
  ]);
}
