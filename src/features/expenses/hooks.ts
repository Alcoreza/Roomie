import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { expenseRepository } from '@/data';
import { summarizeMeralco, summarizeMonth } from '@/domain/insights';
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

/** "This month" totals for Home, derived from the room's expenses. */
export function useMonthSummary(roomId: ID, memberId: ID | undefined) {
  const expenses = useExpenses(roomId);
  const [now] = useState(() => new Date());
  const summary = useMemo(
    () => (expenses.data ? summarizeMonth(expenses.data, memberId, now) : undefined),
    [expenses.data, memberId, now],
  );
  return { ...expenses, summary };
}

/** Meralco page figures, derived from the room's expenses. */
export function useMeralcoSummary(roomId: ID) {
  const expenses = useExpenses(roomId);
  const [now] = useState(() => new Date());
  const summary = useMemo(
    () => (expenses.data ? summarizeMeralco(expenses.data, now) : undefined),
    [expenses.data, now],
  );
  return { ...expenses, summary };
}
