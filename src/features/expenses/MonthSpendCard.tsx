import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SkeletonBlock } from '@/components/feedback';
import { AppText, HeroCard } from '@/components/ui';
import { monthLabel, summarizeCategories, summarizeMonth } from '@/domain/insights';
import { CATEGORY_SHORT_LABELS } from '@/domain/labels';
import type { Expense, ID } from '@/domain/models';
import { formatPHP } from '@/domain/money';
import { fonts, radius, spacing, useColors } from '@/theme';

/**
 * History's accent panel: what the room spent this month and where it went. Each category is
 * a segment of one bar, with a labelled amount underneath, so colour is never the only cue.
 */
export function MonthSpendCard({
  expenses,
  memberId,
}: {
  expenses: readonly Expense[] | undefined;
  memberId: ID | undefined;
}) {
  const colors = useColors();
  const [now] = useState(() => new Date());
  const data = useMemo(
    () =>
      expenses
        ? {
            month: summarizeMonth(expenses, memberId, now),
            categories: summarizeCategories(expenses, now),
          }
        : null,
    [expenses, memberId, now],
  );
  const onHero = { color: colors.onHero };
  const muted = { color: colors.onHeroMuted };

  if (!data) {
    return (
      <HeroCard testID="month-spend-loading">
        <View style={styles.loading} accessibilityElementsHidden>
          <SkeletonBlock width="35%" height={14} />
          <SkeletonBlock width="55%" height={36} />
          <SkeletonBlock width="100%" height={10} />
        </View>
      </HeroCard>
    );
  }

  const { month, categories } = data;
  const title = monthLabel(now.toISOString()).split(' ')[0];

  return (
    <HeroCard testID="month-spend">
      <View
        accessible
        accessibilityLabel={`${title}: the room spent ${formatPHP(month.totalCentavos)} on ${
          month.expenseCount
        } expenses. Your share ${formatPHP(month.myShareCentavos)}. ${categories
          .map((c) => `${CATEGORY_SHORT_LABELS[c.category]} ${formatPHP(c.totalCentavos)}`)
          .join(', ')}`}>
        <AppText variant="subhead" style={[muted, styles.medium]}>
          {`Spent in ${title}`}
        </AppText>
        <AppText variant="amount" numeric style={onHero} testID="month-spend-total">
          {formatPHP(month.totalCentavos)}
        </AppText>
        <AppText variant="footnote" style={muted}>
          {`${month.expenseCount} ${month.expenseCount === 1 ? 'expense' : 'expenses'} · your share ${formatPHP(
            month.myShareCentavos,
          )}`}
        </AppText>

        {categories.length > 0 ? (
          <>
            <View style={[styles.bar, { backgroundColor: colors.heroChip }]}>
              {categories.map((c) => (
                <View
                  key={c.category}
                  style={[
                    styles.segment,
                    {
                      flexGrow: c.totalCentavos,
                      backgroundColor: colors.category[c.category].bg,
                    },
                  ]}
                />
              ))}
            </View>
            <View style={styles.legend}>
              {categories.map((c) => (
                <View key={c.category} style={styles.legendItem}>
                  <View
                    style={[styles.swatch, { backgroundColor: colors.category[c.category].bg }]}
                  />
                  <AppText variant="footnote" style={muted} numberOfLines={1}>
                    {CATEGORY_SHORT_LABELS[c.category]}
                  </AppText>
                  <AppText variant="footnote" numeric style={[onHero, styles.medium]}>
                    {formatPHP(c.totalCentavos)}
                  </AppText>
                </View>
              ))}
            </View>
          </>
        ) : (
          <AppText variant="footnote" style={[muted, styles.empty]}>
            Nothing recorded this month yet.
          </AppText>
        )}
      </View>
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  loading: { gap: spacing.sm },
  medium: { fontFamily: fonts.bodyMedium },
  bar: {
    flexDirection: 'row',
    height: 10,
    gap: 2,
    borderRadius: radius.full,
    overflow: 'hidden',
    marginTop: spacing.md,
  },
  segment: { flexBasis: 0, minWidth: 6 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.md,
    rowGap: spacing.xxs,
    marginTop: spacing.sm,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  empty: { marginTop: spacing.sm },
});
