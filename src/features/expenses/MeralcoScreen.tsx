import { useRouter } from 'expo-router';
import { Fragment, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorState, SkeletonBlock } from '@/components/feedback';
import { AppText, Card, Screen, SectionHeader } from '@/components/ui';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { spacing, useColors } from '@/theme';

import { useMemberDirectory } from '../rooms/hooks';
import { ExpenseRow } from './ExpenseRow';
import { useMeralcoSummary } from './hooks';
import { AddMeralcoButton, LatestMeralcoCard } from './LatestMeralcoCard';

/** Meralco tracking: the latest load, how often the room tops up, and every load so far. */
export function MeralcoScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const colors = useColors();
  const meralco = useMeralcoSummary(roomId);
  const { directory } = useMemberDirectory(roomId);
  const openExpense = useCallback((id: string) => router.push(`/expenses/${id}`), [router]);

  const summary = meralco.summary;
  const stats = [
    {
      label: 'Spent this month',
      value: summary ? formatPHP(summary.monthTotalCentavos) : undefined,
    },
    {
      label: 'Loads',
      value: summary ? String(summary.monthCount) : undefined,
    },
    {
      label: 'Tops up every',
      value: summary
        ? summary.averageDaysBetween === null
          ? 'Not enough yet'
          : `${summary.averageDaysBetween} ${summary.averageDaysBetween === 1 ? 'day' : 'days'}`
        : undefined,
    },
  ];

  return (
    <Screen
      testID="meralco-screen"
      refreshing={meralco.isRefetching}
      onRefresh={() => void meralco.refetch()}
      footer={<AddMeralcoButton />}>
      <LatestMeralcoCard roomId={roomId} />

      {meralco.isError ? (
        <ErrorState error={meralco.error} onRetry={() => meralco.refetch()} compact />
      ) : summary && summary.records.length === 0 ? null : (
        <>
          <Card padded={false} testID="meralco-stats">
            <View style={styles.statRow}>
              {stats.map((stat, index) => (
                <View
                  key={stat.label}
                  style={[
                    styles.stat,
                    index > 0
                      ? {
                          borderLeftWidth: StyleSheet.hairlineWidth,
                          borderLeftColor: colors.separator,
                        }
                      : null,
                  ]}
                  accessible
                  accessibilityLabel={`${stat.label}: ${stat.value ?? 'loading'}`}>
                  <AppText variant="caption" tone="secondary" numberOfLines={1}>
                    {stat.label}
                  </AppText>
                  {stat.value === undefined ? (
                    <SkeletonBlock width="80%" height={20} />
                  ) : (
                    <AppText variant="headline" numeric numberOfLines={1} adjustsFontSizeToFit>
                      {stat.value}
                    </AppText>
                  )}
                </View>
              ))}
            </View>
          </Card>

          <SectionHeader title="All loads" />
          {summary ? (
            <Card padded={false} testID="meralco-list">
              {summary.records.map((expense, index) => (
                <Fragment key={expense.id}>
                  {index > 0 ? (
                    <View style={[styles.divider, { backgroundColor: colors.separator }]} />
                  ) : null}
                  <ExpenseRow
                    expense={expense}
                    payerName={
                      directory?.current?.id === expense.payerMemberId
                        ? 'You'
                        : (directory?.nameOf(expense.payerMemberId) ?? '…')
                    }
                    onPress={openExpense}
                    showDate
                  />
                </Fragment>
              ))}
            </Card>
          ) : (
            <Card>
              <SkeletonBlock width="100%" height={48} />
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statRow: { flexDirection: 'row' },
  stat: { flex: 1, paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.sm, gap: 4 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md },
});
