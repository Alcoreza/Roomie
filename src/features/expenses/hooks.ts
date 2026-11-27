import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { expenseRepository } from '@/data';
import type { CreateExpenseInput, ID } from '@/domain/models';

import { expenseKeys, invalidateLedger } from '../queryKeys';

export function useExpenses(roomId: ID) {
  return useQuery({
    queryKey: expenseKeys.all(roomId),
    queryFn: () => expenseRepository.list(roomId),
  });
}

export function useExpense(roomId: ID, expenseId: ID) {
  return useQuery({
    queryKey: expenseKeys.detail(roomId, expenseId),
    queryFn: () => expenseRepository.getById(expenseId),
  });
}

export function useLatestMeralco(roomId: ID) {
  return useQuery({
    queryKey: expenseKeys.latestMeralco(roomId),
    queryFn: () => expenseRepository.getLatestMeralco(roomId),
  });
}

export function useCreateExpense(roomId: ID) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateExpenseInput) => expenseRepository.create(input),
    onSuccess: () => invalidateLedger(queryClient, roomId),
  });
}

export function useVoidExpense(roomId: ID) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ expenseId, actorMemberId }: { expenseId: ID; actorMemberId: ID }) =>
      expenseRepository.void(expenseId, actorMemberId),
    onSuccess: () => invalidateLedger(queryClient, roomId),
  });
}
