import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { settlementRepository } from '@/data';
import type { CreateSettlementInput, ID } from '@/domain/models';

import { invalidateLedger, settlementKeys } from '../queryKeys';

export function useSettlements(roomId: ID) {
  return useQuery({
    queryKey: settlementKeys.all(roomId),
    queryFn: () => settlementRepository.list(roomId),
  });
}

export function useCreateSettlement(roomId: ID) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSettlementInput) => settlementRepository.create(input),
    onSuccess: () => invalidateLedger(queryClient, roomId),
  });
}

export function useVoidSettlement(roomId: ID) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ settlementId, actorMemberId }: { settlementId: ID; actorMemberId: ID }) =>
      settlementRepository.void(settlementId, actorMemberId),
    onSuccess: () => invalidateLedger(queryClient, roomId),
  });
}
