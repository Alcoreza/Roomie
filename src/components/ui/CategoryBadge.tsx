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

export function CategoryIcon({
  category,
  size = 40,
}: {
  category: ExpenseCategory;
  size?: number;
}) {
  const tint = useColors().category[category];
  return (
    <View
      style={[
        styles.iconWrap,
        {
          width: size,
          height: size,
          backgroundColor: tint.bg,
        },
      ]}>
      <Icon name={CATEGORY_ICONS[category]} size={size * 0.5} color={tint.fg} />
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
  iconWrap: {
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
