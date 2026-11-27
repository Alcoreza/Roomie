import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ErrorState, SkeletonBlock } from '@/components/feedback';
import { AppText, Avatar, Button, Card, CategoryIcon, StatusPill } from '@/components/ui';
import { amountOwed } from '@/domain/calculateBalances';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { formatDateTime, formatRelative } from '@/utils/dates';
import { radius, spacing, useColors } from '@/theme';

import { useRoomBalances } from '../balances/hooks';
import { useMemberDirectory } from '../rooms/hooks';
import { useLatestMeralco } from './hooks';

/**
 * Answers the app's main question: who loaded Meralco last, how much, when, and whether the
 * others have settled up with them.
 */
export function LatestMeralcoCard({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const colors = useColors();
  const latest = useLatestMeralco(roomId);
  const balances = useRoomBalances(roomId);
  const { directory } = useMemberDirectory(roomId);

  if (latest.isPending) {
    return (
      <Card testID="latest-meralco-loading">
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Loading the latest Meralco load"
          style={styles.skeleton}>
          <SkeletonBlock width={40} height={40} rounded={radius.md} />
          <SkeletonBlock width="60%" height={14} />
          <SkeletonBlock width="40%" height={28} />
          <SkeletonBlock width="80%" height={12} />
        </View>
      </Card>
    );
  }

  if (latest.isError) {
    return (
      <Card testID="latest-meralco-error">
        <ErrorState
          error={latest.error}
          onRetry={() => latest.refetch()}
          retrying={latest.isRefetching}
          compact
          testID="latest-meralco-error-state"
        />
      </Card>
    );
  }

  if (!latest.data) {
    return (
      <Card testID="latest-meralco-empty">
        <EmptyState
          icon="bolt"
          title="No Meralco load yet"
          message="When someone tops up, add it here so everyone can see who paid and what they owe."
          compact
        />
      </Card>
    );
  }

  const expense = latest.data;
  const payerName = directory?.nameOf(expense.payerMemberId) ?? 'Someone';
  const payerIsMe = directory?.current?.id === expense.payerMemberId;
  const others = expense.shares.filter((s) => s.memberId !== expense.payerMemberId);
  // A share counts as settled when that roommate no longer owes the payer anything overall.
  const settledIds = balances.data
    ? others
        .filter((s) => amountOwed(balances.data, s.memberId, expense.payerMemberId) === 0)
        .map((s) => s.memberId)
    : null;

  return (
    <Card
      tone="primary"
      onPress={() => router.push(`/expenses/${expense.id}`)}
      accessibilityLabel={`Latest Meralco load: ${payerIsMe ? 'you' : payerName} paid ${formatPHP(
        expense.amountCentavos,
      )} on ${formatDateTime(expense.paidAt)}.${
        settledIds ? ` ${settledIds.length} of ${others.length} settled.` : ''
      }`}
      accessibilityHint="Opens the expense details"
      testID="latest-meralco">
      <View style={styles.header}>
        <CategoryIcon category="meralco" size={36} />
        <AppText variant="subhead" style={{ color: colors.onPrimarySoft }}>
          Latest Meralco load
        </AppText>
        <AppText variant="footnote" tone="secondary" style={styles.when}>
          {formatRelative(expense.paidAt)}
        </AppText>
      </View>
      <AppText variant="display" numeric testID="latest-meralco-amount">
        {formatPHP(expense.amountCentavos)}
      </AppText>
      <View style={styles.payer}>
        <Avatar name={payerName} seed={expense.payerMemberId} size={28} />
        <AppText variant="body" style={styles.flex}>
          <AppText variant="bodyStrong">{payerIsMe ? 'You' : payerName}</AppText>
          {` paid · ${formatDateTime(expense.paidAt)}`}
        </AppText>
      </View>
      {others.length > 0 ? (
        <View style={styles.status}>
          {settledIds ? (
            <>
              <StatusPill
                label={`${settledIds.length} of ${others.length} settled`}
                tone={settledIds.length === others.length ? 'positive' : 'neutral'}
                icon={settledIds.length === others.length ? 'checkCircle' : undefined}
              />
              <View style={styles.shareList}>
                {others.map((share) => {
                  const settled = settledIds.includes(share.memberId);
                  const name = directory?.shortNameOf(share.memberId) ?? '…';
                  return (
                    <AppText key={share.memberId} variant="footnote" tone="secondary" numeric>
                      {`${settled ? '✓' : '○'} ${name} · ${formatPHP(share.amountCentavos)} share · ${
                        settled ? 'settled up' : 'still owes'
                      }`}
                    </AppText>
                  );
                })}
              </View>
              <AppText variant="caption" tone="muted">
                {`Settled up means they don't owe ${payerIsMe ? 'you' : payerName} anything overall right now.`}
              </AppText>
            </>
          ) : (
            <SkeletonBlock width="50%" height={12} />
          )}
        </View>
      ) : null}
      <AppText variant="subhead" tone="primary" style={styles.details}>
        {'View details ›'}
      </AppText>
    </Card>
  );
}

export function AddMeralcoButton() {
  const router = useRouter();
  return (
    <Button
      title="Add Meralco Load"
      icon="bolt"
      size="lg"
      onPress={() => router.push('/expenses/meralco-new')}
      testID="add-meralco"
    />
  );
}

const styles = StyleSheet.create({
  skeleton: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs },
  when: { marginLeft: 'auto' },
  payer: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  flex: { flex: 1 },
  status: { marginTop: spacing.sm, gap: spacing.xs },
  shareList: { gap: 2 },
  details: { marginTop: spacing.sm },
});
