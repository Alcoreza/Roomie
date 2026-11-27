import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ErrorState, SkeletonBlock } from '@/components/feedback';
import { AppText, Avatar, Button, Card, HeroCard, Icon } from '@/components/ui';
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
        <Icon name="bolt" size={20} color={colors.onHero} />
        <AppText variant="subhead" style={[onHero, styles.label]}>
          {expense.meralcoBilling === 'postpaid' ? 'Latest Meralco bill' : 'Latest Meralco load'}
        </AppText>
        <View style={[styles.whenChip, { backgroundColor: colors.heroChip }]}>
          <AppText variant="caption" style={onHero}>
            {formatRelative(expense.paidAt)}
          </AppText>
        </View>
      </View>
      <AppText variant="amount" numeric style={onHero} testID="latest-meralco-amount">
        {formatPHP(expense.amountCentavos)}
      </AppText>
      <View style={styles.payer}>
        <Avatar name={payerName} seed={expense.payerMemberId} size={28} ringColor={colors.onHero} />
        <AppText variant="body" style={[onHero, styles.flex]}>
          <AppText variant="bodyStrong" style={onHero}>
            {payerIsMe ? 'You' : payerName}
          </AppText>
          {` paid · ${formatDateTime(expense.paidAt)}`}
        </AppText>
      </View>
      <View style={[styles.typeChip, { backgroundColor: colors.heroChip }]}>
        <AppText variant="caption" style={onHero} testID="latest-meralco-sharing">
          {describeSharing(expense)}
        </AppText>
      </View>
      {expense.splitMode === 'none' ? (
        <AppText variant="footnote" style={[onHero, styles.status]}>
          {`${payerIsMe ? 'Your' : `${payerName.split(' ')[0]}'s`} turn in the load schedule. Nobody owes anything for this one.`}
        </AppText>
      ) : null}
      {others.length > 0 ? (
        <View style={styles.status}>
          {settledIds ? (
            <>
              <View style={styles.progressRow}>
                <AppText variant="caption" style={onHero}>
                  {`${settledCount} of ${others.length} settled up`}
                </AppText>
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
              </View>
              <View style={styles.shareList}>
                {others.map((share) => {
                  const settled = settledIds.includes(share.memberId);
                  const name = directory?.shortNameOf(share.memberId) ?? '…';
                  return (
                    <View
                      key={share.memberId}
                      style={[styles.shareChip, { backgroundColor: colors.heroChip }]}>
                      <AppText variant="caption" style={onHero} numeric>
                        {`${settled ? '✓' : '○'} ${name} · ${formatPHP(share.amountCentavos)} · ${
                          settled ? 'settled up' : 'still owes'
                        }`}
                      </AppText>
                    </View>
                  );
                })}
              </View>
              <AppText variant="caption" style={[onHero, styles.note]}>
                {`Settled up means they don't owe ${payerIsMe ? 'you' : payerName.split(' ')[0]} anything overall right now.`}
              </AppText>
            </>
          ) : (
            <SkeletonBlock width="50%" height={12} />
          )}
        </View>
      ) : null}
      <AppText variant="subhead" style={[onHero, styles.details]}>
        {'View details ›'}
      </AppText>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm },
  label: { fontFamily: fonts.bodyMedium, flexShrink: 1 },
  whenChip: {
    marginLeft: 'auto',
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  payer: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xxs },
  flex: { flex: 1 },
  typeChip: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  status: { marginTop: spacing.md, gap: spacing.xs },
  progressRow: { gap: 6 },
  track: { height: 6, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.full },
  shareList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  shareChip: { paddingHorizontal: spacing.xs, paddingVertical: 4, borderRadius: radius.full },
  note: { opacity: 0.95 },
  details: { marginTop: spacing.md, fontFamily: fonts.bodyBold },
});
