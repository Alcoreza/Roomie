import { useQuery } from '@tanstack/react-query';

import { activityRepository } from '@/data';
import type { ID } from '@/domain/models';

import { activityKeys } from '../queryKeys';

export function useActivity(roomId: ID, limit?: number) {
  return useQuery({
    queryKey: [...activityKeys.room(roomId), { limit: limit ?? null }],
    queryFn: () => activityRepository.list(roomId, { limit }),
  });
}
