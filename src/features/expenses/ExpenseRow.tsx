import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, CategoryIcon, StatusPill } from '@/components/ui';
import { CATEGORY_LABELS, describeSharing } from '@/domain/labels';
import { formatPHP } from '@/domain/money';
import type { Expense } from '@/domain/models';
import { formatDateTime } from '@/utils/dates';
import { spacing, touchTarget, useColors } from '@/theme';

export interface ExpenseRowProps {
  expense: Expense;
  payerName: string;
  onPress: (expenseId: string) => void;
}

/** History row: category, payer, amount, date and voided status, all as text. */
export const ExpenseRow = memo(function ExpenseRow({
  expense,
  payerName,
  onPress,
}: ExpenseRowProps) {
  const colors = useColors();
  const voided = expense.status === 'voided';
  const label = CATEGORY_LABELS[expense.category];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${formatPHP(expense.amountCentavos)}, paid by ${payerName}, ${formatDateTime(
        expense.paidAt,
      )}${voided ? ', voided' : ''}`}
      accessibilityHint="Opens the expense details"
      onPress={() => onPress(expense.id)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.surfaceMuted : colors.surface },
      ]}
      testID={`expense-row-${expense.id}`}>
      <CategoryIcon category={expense.category} />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1} style={voided ? styles.voidedText : null}>
          {label}
        </AppText>
        <AppText variant="footnote" tone="muted" numberOfLines={3}>
          {`${payerName} paid · ${formatDateTime(expense.paidAt)}`}
          {expense.category === 'meralco' || expense.splitMode === 'none'
            ? `
${describeSharing(expense)}`
            : ''}
        </AppText>
        {voided ? <StatusPill label="Voided" tone="danger" icon="void" /> : null}
      </View>
      <AppText
        variant="bodyStrong"
        numeric
        tone={voided ? 'muted' : 'default'}
        style={voided ? styles.voidedText : null}>
        {formatPHP(expense.amountCentavos)}
      </AppText>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  text: { flex: 1, gap: 2 },
  voidedText: { textDecorationLine: 'line-through' },
});
