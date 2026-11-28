import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ErrorState, SkeletonBlock } from '@/components/feedback';
import { AppText, Button, Card, HeroCard, Icon } from '@/components/ui';
import { amountOwed } from '@/domain/calculateBalances';
import { describeSharing } from '@/domain/labels';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { formatDateTime, formatRelative } from '@/utils/dates';
import { fonts, radius, spacing, useColors } from '@/theme';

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
          mascot="happy"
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

  const onHero = { color: colors.onHero };
  const muted = { color: colors.onHeroMuted };
  const settledCount = settledIds?.length ?? 0;
  const progress = others.length > 0 ? settledCount / others.length : 1;

  return (
    <HeroCard
      onPress={() => router.push(`/expenses/${expense.id}`)}
      accessibilityLabel={`Latest Meralco load: ${payerIsMe ? 'you' : payerName} paid ${formatPHP(
        expense.amountCentavos,
      )} on ${formatDateTime(expense.paidAt)}.${
        settledIds ? ` ${settledCount} of ${others.length} settled up.` : ''
      }`}
      accessibilityHint="Opens the expense details"
      testID="latest-meralco">
      <View style={styles.header}>
        <Icon name="bolt" size={18} color={colors.onHeroMuted} />
        <AppText variant="subhead" style={[muted, styles.label]}>
          {expense.meralcoBilling === 'postpaid' ? 'Latest Meralco bill' : 'Latest Meralco load'}
        </AppText>
        <AppText variant="subhead" style={muted}>
          {formatRelative(expense.paidAt)}
        </AppText>
        <Icon name="chevronRight" size={16} color={colors.onHeroMuted} />
      </View>
      <AppText variant="amount" numeric style={onHero} testID="latest-meralco-amount">
        {formatPHP(expense.amountCentavos)}
      </AppText>
      <AppText variant="body" style={muted}>
        <AppText variant="bodyStrong" style={onHero}>
          {payerIsMe ? 'You' : payerName}
        </AppText>
        {` paid · ${formatDateTime(expense.paidAt)}`}
      </AppText>

      <View style={[styles.divider, { backgroundColor: colors.heroChip }]} />

      <View style={styles.footer}>
        <AppText variant="footnote" style={muted} testID="latest-meralco-sharing">
          {describeSharing(expense)}
        </AppText>
        {expense.splitMode === 'none' ? (
          <AppText variant="footnote" style={onHero}>
            No one owes
          </AppText>
        ) : others.length > 0 ? (
          settledIds ? (
            <View style={styles.progressRow}>
              <View
                style={[styles.track, { backgroundColor: colors.heroChip }]}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants">
                <View
                  style={[
                    styles.fill,
                    { width: `${Math.round(progress * 100)}%`, backgroundColor: colors.onHero },
                  ]}
                />
              </View>
              <AppText variant="footnote" style={onHero} numeric>
                {`${settledCount}/${others.length} settled`}
              </AppText>
            </View>
          ) : (
            <SkeletonBlock width={80} height={10} />
          )
        ) : null}
      </View>
    </HeroCard>
  );
}

export function AddMeralcoButton() {
  const router = useRouter();
  return (
    <Button
      title="Add Meralco"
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
  label: { flex: 1, fontFamily: fonts.bodyMedium },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: spacing.md },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  track: { width: 64, height: 4, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: 4, borderRadius: radius.full },
});
