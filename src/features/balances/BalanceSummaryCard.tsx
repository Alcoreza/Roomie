import { StyleSheet, View } from 'react-native';

import { ErrorState, SkeletonBlock } from '@/components/feedback';
import { AppText, Card } from '@/components/ui';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { spacing, useColors } from '@/theme';

import { useBalanceSummary } from './hooks';

/** "You owe" and "You are owed" side by side. Labels carry the meaning; colour only supports it. */
export function BalanceSummaryCard({
  roomId,
  memberId,
  onPress,
}: {
  roomId: ID;
  memberId: ID | undefined;
  onPress?: () => void;
}) {
  const colors = useColors();
  const { summary, isPending, isError, error, refetch } = useBalanceSummary(roomId, memberId);

  if (isError) {
    return (
      <Card>
        <ErrorState error={error} onRetry={() => refetch()} compact />
      </Card>
    );
  }

  const tile = (label: string, value: number | undefined, tone: 'negative' | 'positive') => (
    <View
      style={[
        styles.tile,
        { backgroundColor: tone === 'negative' ? colors.negativeSoft : colors.positiveSoft },
      ]}
      accessible
      accessibilityLabel={
        value === undefined ? `${label}: loading` : `${label}: ${formatPHP(value)}`
      }>
      <AppText variant="subhead" tone="secondary">
        {label}
      </AppText>
      {value === undefined ? (
        <SkeletonBlock width="70%" height={26} />
      ) : (
        <AppText variant="title" numeric tone={value === 0 ? 'secondary' : tone}>
          {formatPHP(value)}
        </AppText>
      )}
    </View>
  );

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={
        summary
          ? `Your balance. You owe ${formatPHP(summary.owesCentavos)}. You are owed ${formatPHP(
              summary.owedCentavos,
            )}.`
          : 'Your balance, loading'
      }
      accessibilityHint={onPress ? 'Opens balances' : undefined}
      testID="balance-summary">
      <View style={styles.row}>
        {tile('You owe', isPending ? undefined : summary?.owesCentavos, 'negative')}
        {tile('You are owed', isPending ? undefined : summary?.owedCentavos, 'positive')}
      </View>
      {summary && summary.owesCentavos === 0 && summary.owedCentavos === 0 ? (
        <AppText variant="footnote" tone="secondary" style={styles.settled}>
          You are all settled up.
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  tile: { flex: 1, minWidth: 140, borderRadius: 12, padding: spacing.sm, gap: spacing.xxs },
  settled: { marginTop: spacing.sm },
});
