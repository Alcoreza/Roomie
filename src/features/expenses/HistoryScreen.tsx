import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback';
import { AppText, Button, Chip } from '@/components/ui';
import { webTabBarOffset } from '@/components/ui/Screen';
import { HISTORY_FILTERS, matchesHistoryFilter, type HistoryFilter } from '@/domain/labels';
import type { Expense, ID } from '@/domain/models';
import { maxContentWidth, radius, screenPadding, spacing, useColors } from '@/theme';

import { useMemberDirectory } from '../rooms/hooks';
import { useExpenses } from './hooks';
import { ExpenseRow } from './ExpenseRow';

export function HistoryScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const expenses = useExpenses(roomId);
  const { directory } = useMemberDirectory(roomId);

  const items = useMemo(
    () => (expenses.data ?? []).filter((e) => matchesHistoryFilter(e.category, filter)),
    [expenses.data, filter],
  );

  const openExpense = useCallback((id: string) => router.push(`/expenses/${id}`), [router]);
  const renderItem = useCallback(
    ({ item, index }: { item: Expense; index: number }) => (
      <View
        style={[
          styles.itemWrap,
          { backgroundColor: colors.surface, borderColor: colors.separator },
          index === 0 ? styles.first : null,
          index === items.length - 1 ? styles.last : null,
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
    ),
    [colors, directory, items.length, openExpense],
  );

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + spacing.md + webTabBarOffset }]}>
      <AppText variant="display" accessibilityRole="header">
        History
      </AppText>
      <AppText variant="subhead" tone="secondary">
        Every expense, newest first. Voided entries stay visible.
      </AppText>
      <View
        style={styles.filters}
        accessibilityRole="radiogroup"
        accessibilityLabel="Filter by category">
        {HISTORY_FILTERS.map((f) => (
          <Chip
            key={f.value}
            label={f.label}
            selected={filter === f.value}
            onPress={() => setFilter(f.value)}
            testID={`history-filter-${f.value}`}
          />
        ))}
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
      filter === 'all' ? (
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
          message="Try another category or show all expenses."
          action={<Button title="Show all" variant="secondary" onPress={() => setFilter('all')} />}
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
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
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
});
