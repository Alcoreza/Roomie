import { StyleSheet, View } from 'react-native';

import { CATEGORY_LABELS } from '@/domain/labels';
import type { ExpenseCategory } from '@/domain/models';
import { radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

const CATEGORY_ICONS: Record<ExpenseCategory, IconName> = {
  meralco: 'bolt',
  water: 'water',
  internet: 'internet',
  groceries: 'groceries',
  rent: 'rent',
  other: 'other',
};

/** Category glyph in the category's colour. Fixed-width box keeps rows aligned. */
export function CategoryIcon({
  category,
  size = 40,
}: {
  category: ExpenseCategory;
  size?: number;
}) {
  const tint = useColors().category[category];
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <Icon name={CATEGORY_ICONS[category]} size={Math.round(size * 0.6)} color={tint.fg} />
    </View>
  );
}

export function CategoryBadge({ category }: { category: ExpenseCategory }) {
  const tint = useColors().category[category];
  return (
    <View style={[styles.badge, { backgroundColor: tint.bg }]}>
      <Icon name={CATEGORY_ICONS[category]} size={12} color={tint.fg} />
      <AppText variant="caption" style={{ color: tint.fg }}>
        {CATEGORY_LABELS[category]}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  iconBox: { alignItems: 'center', justifyContent: 'center' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xxs,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
});
