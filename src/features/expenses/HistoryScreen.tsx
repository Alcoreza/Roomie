import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback';
import { AppText, Button, SelectField } from '@/components/ui';
import { webTabBarOffset } from '@/components/ui/Screen';
import { HISTORY_FILTERS, matchesHistoryFilter, type HistoryFilter } from '@/domain/labels';
import { monthLabel } from '@/domain/insights';
import type { Expense, ID } from '@/domain/models';
import { formatPHP } from '@/domain/money';
import { maxContentWidth, radius, screenPadding, spacing, useColors } from '@/theme';

import { useMemberDirectory } from '../rooms/hooks';
import { useExpenses } from './hooks';
import { MonthSpendCard } from './MonthSpendCard';
import { ExpenseRow } from './ExpenseRow';

export function HistoryScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [payer, setPayer] = useState<ID | 'all'>('all');
  const expenses = useExpenses(roomId);
  const { directory } = useMemberDirectory(roomId);

  const items = useMemo(
    () =>
      (expenses.data ?? []).filter(
        (e) =>
          matchesHistoryFilter(e.category, filter) &&
          (payer === 'all' || e.payerMemberId === payer),
      ),
    [expenses.data, filter, payer],
  );

  // Group rows by month: each month gets a header with its active total.
  const groups = useMemo(() => {
    const meta = items.map((item, index) => {
      const label = monthLabel(item.paidAt);
      const prev = items[index - 1];
      const next = items[index + 1];
      return {
        label,
        first: !prev || monthLabel(prev.paidAt) !== label,
        last: !next || monthLabel(next.paidAt) !== label,
      };
    });
    const totals = new Map<string, number>();
    items.forEach((item, index) => {
      if (item.status !== 'active') return;
      const label = meta[index]!.label;
      totals.set(label, (totals.get(label) ?? 0) + item.amountCentavos);
    });
    return { meta, totals };
  }, [items]);

  const openExpense = useCallback((id: string) => router.push(`/expenses/${id}`), [router]);
  const renderItem = useCallback(
    ({ item, index }: { item: Expense; index: number }) => {
      const meta = groups.meta[index]!;
      return (
        <>
          {meta.first ? (
            <View style={styles.monthHeader} accessibilityRole="header">
              <AppText variant="headline">{meta.label}</AppText>
              <AppText variant="subhead" tone="secondary" numeric>
                {formatPHP(groups.totals.get(meta.label) ?? 0)}
              </AppText>
            </View>
          ) : null}
          <View
            style={[
              styles.itemWrap,
              { backgroundColor: colors.surface, borderColor: colors.separator },
              meta.first ? styles.first : null,
              meta.last ? styles.last : null,
            ]}>
            <ExpenseRow
              expense={item}
              payerName={
                directory?.current?.id === item.payerMemberId
                  ? 'You'
                  : (directory?.nameOf(item.payerMemberId) ?? '…')
              }
              onPress={openExpense}
            />
          </View>
        </>
      );
    },
    [colors, directory, groups, openExpense],
  );

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + spacing.md + webTabBarOffset }]}>
      <AppText variant="display" accessibilityRole="header">
        History
      </AppText>
      <MonthSpendCard expenses={expenses.data} memberId={directory?.current?.id} />
      <View style={styles.filters} accessibilityRole="toolbar" accessibilityLabel="Filters">
        <SelectField
          label="Category"
          value={filter}
          options={HISTORY_FILTERS}
          onChange={setFilter}
          testID="history-filter"
        />
        <SelectField
          label="Paid by"
          value={payer}
          options={[
            { value: 'all', label: 'Anyone' },
            ...(directory?.active ?? []).map((m) => ({
              value: m.id,
              label: directory!.shortNameOf(m.id),
            })),
          ]}
          onChange={setPayer}
          testID="history-payer"
        />
      </View>
      <Button
        title="Add expense"
        icon="add"
        variant="secondary"
        onPress={() => router.push('/expenses/new')}
      />
    </View>
  );

  let empty: React.ReactElement | undefined;
  if (expenses.isPending) {
    empty = (
      <View style={styles.stateGap}>
        <LoadingSkeleton lines={2} label="Loading expenses" />
        <LoadingSkeleton lines={2} label="Loading expenses" />
      </View>
    );
  } else if (expenses.isError) {
    empty = (
      <ErrorState
        error={expenses.error}
        onRetry={() => expenses.refetch()}
        retrying={expenses.isRefetching}
      />
    );
  } else if (items.length === 0) {
    empty =
      filter === 'all' && payer === 'all' ? (
        <EmptyState
          icon="history"
          mascot="happy"
          title="No expenses yet"
          message="Meralco loads and shared expenses will appear here."
        />
      ) : (
        <EmptyState
          icon="history"
          title="Nothing in this filter"
          message="Try another filter or show all expenses."
          action={
            <Button
              title="Show all"
              variant="secondary"
              onPress={() => {
                setFilter('all');
                setPayer('all');
              }}
            />
          }
        />
      );
  }

  return (
    <FlatList
      testID="history-screen"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl * 2 }]}
      data={expenses.isSuccess ? items : []}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={
        <RefreshControl
          refreshing={expenses.isRefetching}
          onRefresh={() => void expenses.refetch()}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: screenPadding,
  },
  header: { gap: spacing.sm, marginBottom: spacing.md },
  filters: { flexDirection: 'row', gap: spacing.xs },
  itemWrap: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  first: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  last: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  stateGap: { gap: spacing.sm },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
});
