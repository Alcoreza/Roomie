import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ErrorState, SkeletonBlock } from '@/components/feedback';
import { AppText, Card, HeroCard } from '@/components/ui';
import { formatPHP } from '@/domain/money';
import type { ID, PairwiseBalance } from '@/domain/models';
import { fonts, spacing, useColors } from '@/theme';

import { useBalanceSummary } from '../balances/hooks';
import { useMonthSummary } from '../expenses/hooks';
import type { MemberDirectory } from './hooks';

/** "Alex ₱120.00 and Bea ₱40.00", largest first, at most three names. */
function describeCounterparts(
  balances: readonly PairwiseBalance[],
  memberId: ID,
  side: 'owe' | 'owed',
  nameOf: (id: ID) => string,
): string {
  const rows = balances
    .filter((b) => (side === 'owe' ? b.debtorMemberId : b.creditorMemberId) === memberId)
    .sort((a, b) => b.amountCentavos - a.amountCentavos)
    .map(
      (b) =>
        `${nameOf(side === 'owe' ? b.creditorMemberId : b.debtorMemberId)} ${formatPHP(b.amountCentavos)}`,
    );
  if (rows.length <= 3) return rows.join(', ');
  return `${rows.slice(0, 3).join(', ')} and ${rows.length - 3} more`;
}

/**
 * Home's one accent panel: where the person stands in the room right now, and what the room
 * spent this month. Tapping it opens Balances.
 */
export function RoomOverviewCard({
  roomId,
  directory,
}: {
  roomId: ID;
  directory: MemberDirectory | null | undefined;
}) {
  const router = useRouter();
  const colors = useColors();
  const memberId = directory?.current?.id;
  const balance = useBalanceSummary(roomId, memberId);
  const month = useMonthSummary(roomId, memberId);

  if (balance.isError) {
    return (
      <Card>
        <ErrorState error={balance.error} onRetry={() => balance.refetch()} compact />
      </Card>
    );
  }

  const onHero = { color: colors.onHero };
  const muted = { color: colors.onHeroMuted };
  const summary = balance.summary;
  const ready = !!summary && !!directory && !!balance.data;

  let headline = '';
  let amount: number | null = null;
  let detail = '';
  if (ready) {
    const nameOf = directory.nameOf;
    if (summary.owesCentavos > 0) {
      headline = 'You owe';
      amount = summary.owesCentavos;
      detail = `To ${describeCounterparts(balance.data, memberId!, 'owe', nameOf)}`;
      if (summary.owedCentavos > 0) {
        detail += `. You're owed ${formatPHP(summary.owedCentavos)}.`;
      }
    } else if (summary.owedCentavos > 0) {
      headline = "You're owed";
      amount = summary.owedCentavos;
      detail = `From ${describeCounterparts(balance.data, memberId!, 'owed', nameOf)}`;
    } else {
      headline = 'All settled up';
      detail = 'You owe nobody and nobody owes you.';
    }
  }

  const stats = [
    { label: 'Room spent this month', value: month.summary?.totalCentavos },
    { label: 'Your share', value: month.summary?.myShareCentavos },
  ];

  return (
    <HeroCard
      onPress={() => router.push('/balances')}
      accessibilityLabel={
        ready
          ? `${headline}${amount !== null ? ` ${formatPHP(amount)}` : ''}. ${detail} ${stats
              .map((s) => (s.value === undefined ? '' : `${s.label}: ${formatPHP(s.value)}.`))
              .join(' ')}`
          : 'Room overview, loading'
      }
      accessibilityHint="Opens balances"
      testID="room-overview">
      {ready ? (
        <View style={styles.top}>
          <AppText variant="subhead" style={[muted, styles.label]} testID="room-overview-headline">
            {headline}
          </AppText>
          {amount !== null ? (
            <AppText variant="amount" numeric style={onHero} testID="room-overview-amount">
              {formatPHP(amount)}
            </AppText>
          ) : (
            <AppText variant="title" style={onHero}>
              Nothing to pay
            </AppText>
          )}
          <AppText variant="footnote" style={muted} numberOfLines={3}>
            {detail}
          </AppText>
        </View>
      ) : (
        <View style={styles.top} accessibilityElementsHidden>
          <SkeletonBlock width="30%" height={14} />
          <SkeletonBlock width="55%" height={36} />
          <SkeletonBlock width="70%" height={12} />
        </View>
      )}

      <View style={[styles.divider, { backgroundColor: colors.heroChip }]} />

      <View style={styles.stats}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.stat}>
            <AppText variant="caption" style={muted} numberOfLines={1}>
              {stat.label}
            </AppText>
            {stat.value === undefined ? (
              <SkeletonBlock width="60%" height={18} />
            ) : (
              <AppText variant="headline" numeric style={onHero} numberOfLines={1}>
                {formatPHP(stat.value)}
              </AppText>
            )}
          </View>
        ))}
      </View>
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  top: { gap: spacing.xxs },
  label: { fontFamily: fonts.bodyMedium },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: spacing.md },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: 2 },
});
