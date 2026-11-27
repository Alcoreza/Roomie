import { StyleSheet, View } from 'react-native';

import { SkeletonBlock } from '@/components/feedback';
import { AppText } from '@/components/ui';
import { CATEGORY_LABELS, METHOD_LABELS } from '@/domain/labels';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { formatShortDate } from '@/utils/dates';
import { spacing, useColors } from '@/theme';

import { usePairBreakdown } from './hooks';

/** Explains a balance: each expense share and payment between the two people. */
export function PairBreakdown({
  roomId,
  debtorId,
  creditorId,
  nameOf,
}: {
  roomId: ID;
  debtorId: ID;
  creditorId: ID;
  nameOf: (id: ID) => string;
}) {
  const colors = useColors();
  const { items, expenses, settlements, isLoading } = usePairBreakdown(
    roomId,
    debtorId,
    creditorId,
    true,
  );

  if (isLoading || !items) return <SkeletonBlock height={48} />;

  const debtor = nameOf(debtorId);
  return (
    <View style={[styles.box, { borderTopColor: colors.separator }]} testID="pair-breakdown">
      <AppText variant="footnote" tone="secondary">
        {`What adds up to what ${debtor === 'You' ? 'you owe' : `${debtor} owes`}:`}
      </AppText>
      {items.map((item) => {
        let label = '';
        if (item.kind === 'expense') {
          const e = expenses?.find((x) => x.id === item.recordId);
          label = e
            ? `${CATEGORY_LABELS[e.category]} paid by ${nameOf(e.payerMemberId)}`
            : 'Expense';
        } else {
          const s = settlements?.find((x) => x.id === item.recordId);
          label = s
            ? `${nameOf(s.fromMemberId)} paid ${nameOf(s.toMemberId)} (${METHOD_LABELS[s.method]})`
            : 'Payment';
        }
        return (
          <View key={`${item.kind}-${item.recordId}`} style={styles.row}>
            <AppText variant="footnote" tone="muted" style={styles.date}>
              {formatShortDate(item.at)}
            </AppText>
            <AppText variant="footnote" style={styles.label}>
              {label}
            </AppText>
            <AppText
              variant="footnote"
              numeric
              tone={item.effectCentavos > 0 ? 'default' : 'secondary'}>
              {formatPHP(item.effectCentavos, { signed: true })}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xxs,
  },
  row: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-start' },
  date: { width: 52 },
  label: { flex: 1 },
});
