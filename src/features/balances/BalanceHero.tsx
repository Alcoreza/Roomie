import { StyleSheet, View } from 'react-native';

import { Rumi } from '@/components/brand/rumi';
import { SkeletonBlock } from '@/components/feedback';
import { AppText, HeroCard } from '@/components/ui';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { spacing, useColors } from '@/theme';

import { useBalanceSummary } from './hooks';

/**
 * Net position plus the two totals behind it, in one solid panel. Rumi reacts:
 * happy when you are owed overall, asleep when everyone is settled.
 */
export function BalanceHero({ roomId, memberId }: { roomId: ID; memberId: ID | undefined }) {
  const colors = useColors();
  const { summary } = useBalanceSummary(roomId, memberId);
  const onHero = { color: colors.onHero };
  const muted = { color: colors.onHeroMuted };

  const net = summary ? summary.owedCentavos - summary.owesCentavos : null;
  const headline =
    net === null
      ? ''
      : net === 0
        ? 'All settled up'
        : net > 0
          ? "You're owed overall"
          : 'You owe overall';

  return (
    <HeroCard
      accessibilityLabel={
        summary
          ? `${headline}: ${formatPHP(Math.abs(net ?? 0))}. You owe ${formatPHP(
              summary.owesCentavos,
            )}. You are owed ${formatPHP(summary.owedCentavos)}.`
          : 'Your balance, loading'
      }
      testID="balance-hero">
      <View style={styles.row}>
        <View style={styles.flex}>
          <AppText variant="subhead" style={muted}>
            {summary ? headline : 'Your balance'}
          </AppText>
          {summary ? (
            <AppText variant="amount" numeric style={onHero}>
              {formatPHP(Math.abs(net ?? 0))}
            </AppText>
          ) : (
            <SkeletonBlock width="60%" height={36} />
          )}
        </View>
        <Rumi
          size={72}
          state={net === 0 ? 'sleeping' : net !== null && net > 0 ? 'happy' : 'idle'}
        />
      </View>

      <View style={[styles.divider, { backgroundColor: colors.heroChip }]} />

      <View style={styles.row}>
        <View style={styles.flex}>
          <AppText variant="footnote" style={muted}>
            You owe
          </AppText>
          <AppText variant="headline" numeric style={onHero}>
            {summary ? formatPHP(summary.owesCentavos) : '—'}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="footnote" style={muted}>
            You are owed
          </AppText>
          <AppText variant="headline" numeric style={onHero}>
            {summary ? formatPHP(summary.owedCentavos) : '—'}
          </AppText>
        </View>
      </View>
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1, gap: 2 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: spacing.md },
});
