import { StyleSheet, View } from 'react-native';

import { Rumi } from '@/components/brand/rumi';
import { SkeletonBlock } from '@/components/feedback';
import { AppText, HeroCard } from '@/components/ui';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { radius, spacing, useColors } from '@/theme';

import { useBalanceSummary } from './hooks';

/** Net position at a glance, with Rumi reacting: happy when owed, asleep when settled. */
export function BalanceHero({ roomId, memberId }: { roomId: ID; memberId: ID | undefined }) {
  const colors = useColors();
  const { summary } = useBalanceSummary(roomId, memberId);
  const onHero = { color: colors.onHero };

  const net = summary ? summary.owedCentavos - summary.owesCentavos : null;
  const headline =
    net === null
      ? ''
      : net === 0
        ? 'All settled up'
        : net > 0
          ? `You're owed ${formatPHP(net)} overall`
          : `You owe ${formatPHP(-net)} overall`;

  return (
    <HeroCard
      accessibilityLabel={summary ? `Your net balance. ${headline}.` : 'Your balance, loading'}
      testID="balance-hero">
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="subhead" style={onHero}>
            Your net balance
          </AppText>
          {summary ? (
            <AppText variant="amount" numeric style={onHero}>
              {formatPHP(Math.abs(net ?? 0))}
            </AppText>
          ) : (
            <SkeletonBlock width="60%" height={36} />
          )}
          {summary ? (
            <View style={[styles.pill, { backgroundColor: colors.heroChip }]}>
              <AppText variant="caption" style={onHero}>
                {headline}
              </AppText>
            </View>
          ) : null}
        </View>
        <Rumi
          size={88}
          state={net === 0 ? 'sleeping' : net !== null && net > 0 ? 'happy' : 'idle'}
        />
      </View>
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flex: 1, gap: spacing.xxs },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: radius.full,
    marginTop: spacing.xxs,
  },
});
