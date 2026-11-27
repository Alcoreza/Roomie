import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { balanceRepository } from '@/data';
import {
  explainPairBalance,
  summarizeForMember,
  type BalanceContribution,
} from '@/domain/calculateBalances';
import type { ID } from '@/domain/models';

import { useExpenses } from '../expenses/hooks';
import { balanceKeys } from '../queryKeys';
import { useSettlements } from '../settlements/hooks';

export function useRoomBalances(roomId: ID) {
  return useQuery({
    queryKey: balanceKeys.room(roomId),
    queryFn: () => balanceRepository.getRoomBalances(roomId),
  });
}

/** "You owe" / "You are owed" totals for one member. */
export function useBalanceSummary(roomId: ID, memberId: ID | undefined) {
  const query = useRoomBalances(roomId);
  const summary = useMemo(
    () => (query.data && memberId ? summarizeForMember(query.data, memberId) : null),
    [query.data, memberId],
  );
  return { ...query, summary };
}

/** The records that make up the balance between two members, for the "why" view. */
export function usePairBreakdown(roomId: ID, debtorId: ID, creditorId: ID, enabled: boolean) {
  const expenses = useExpenses(roomId);
  const settlements = useSettlements(roomId);
  const items = useMemo<BalanceContribution[] | null>(() => {
    if (!enabled || !expenses.data || !settlements.data) return null;
    return explainPairBalance(expenses.data, settlements.data, debtorId, creditorId);
  }, [enabled, expenses.data, settlements.data, debtorId, creditorId]);
  return {
    items,
    expenses: expenses.data,
    settlements: settlements.data,
    isLoading: expenses.isLoading || settlements.isLoading,
    error: expenses.error ?? settlements.error,
  };
}
