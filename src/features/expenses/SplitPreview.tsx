import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, Card } from '@/components/ui';
import { formatPHP } from '@/domain/money';
import type { ExpenseShare, ID } from '@/domain/models';
import { spacing, useColors } from '@/theme';

export interface SplitPreviewProps {
  shares: ExpenseShare[] | null;
  totalCentavos: number | null;
  payerMemberId: ID;
  nameOf: (id: ID) => string;
  /** Message to show when no preview can be computed yet. */
  hint?: string;
  testID?: string;
}

/**
 * Shows every member's final share before saving (PRODUCT_PLAN.md §4) and explains how it was
 * computed, including where any leftover centavo went.
 */
export function SplitPreview({
  shares,
  totalCentavos,
  payerMemberId,
  nameOf,
  hint,
  testID = 'split-preview',
}: SplitPreviewProps) {
  const colors = useColors();

  if (!shares || totalCentavos === null) {
    return (
      <Card tone="muted" testID={testID}>
        <AppText variant="subhead" tone="secondary">
          {hint ?? 'Enter an amount to see how it splits.'}
        </AppText>
      </Card>
    );
  }

  const base = Math.floor(totalCentavos / shares.length);
  const remainder = totalCentavos - base * shares.length;
  const payerName = nameOf(payerMemberId);
  const othersOwe =
    totalCentavos - (shares.find((s) => s.memberId === payerMemberId)?.amountCentavos ?? 0);

  return (
    <Card testID={testID}>
      <AppText variant="headline" accessibilityRole="header">
        Split preview
      </AppText>
      <AppText
        variant="subhead"
        tone="secondary"
        style={styles.explain}
        testID={`${testID}-explain`}>
        {`${formatPHP(totalCentavos)} ÷ ${shares.length} ${shares.length === 1 ? 'person' : 'people'} = ${formatPHP(base)} each`}
        {remainder > 0
          ? `. The extra ${formatPHP(remainder)} goes to ${payerName}'s share because they paid.`
          : '.'}
      </AppText>
      <View style={styles.rows}>
        {shares.map((share) => {
          const isPayer = share.memberId === payerMemberId;
          const name = nameOf(share.memberId);
          return (
            <View
              key={share.memberId}
              style={[styles.row, { borderTopColor: colors.separator }]}
              accessible
              accessibilityLabel={
                isPayer
                  ? `${name}, paid, own share ${formatPHP(share.amountCentavos)} already covered`
                  : `${name} owes ${payerName} ${formatPHP(share.amountCentavos)}`
              }
              testID={`${testID}-row`}>
              <Avatar name={name} seed={share.memberId} size={28} />
              <View style={styles.rowText}>
                <AppText variant="body" numberOfLines={1}>
                  {name}
                </AppText>
                <AppText variant="footnote" tone={isPayer ? 'muted' : 'secondary'}>
                  {isPayer ? 'Paid · own share already covered' : `Owes ${payerName}`}
                </AppText>
              </View>
              <AppText variant="bodyStrong" numeric>
                {formatPHP(share.amountCentavos)}
              </AppText>
            </View>
          );
        })}
      </View>
      <View style={[styles.total, { borderTopColor: colors.border }]}>
        <AppText variant="subhead" tone="secondary" style={styles.rowText}>
          {`Others owe ${payerName}`}
        </AppText>
        <AppText variant="headline" numeric testID={`${testID}-others-owe`}>
          {formatPHP(othersOwe)}
        </AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  explain: { marginTop: spacing.xxs, marginBottom: spacing.xs },
  rows: {},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1 },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.sm,
    marginTop: spacing.xxs,
    borderTopWidth: 1,
  },
});
