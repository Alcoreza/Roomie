import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { spacing, touchTarget, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  showChevron?: boolean;
  divider?: boolean;
  destructive?: boolean;
  testID?: string;
}

/** A grouped-list row: separators instead of a card per row. */
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  showChevron = !!onPress,
  divider = false,
  destructive = false,
  testID,
}: ListRowProps) {
  const colors = useColors();
  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <AppText variant="body" tone={destructive ? 'danger' : 'default'} numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="footnote" tone="muted" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
      {showChevron ? <Icon name="chevronRight" size={16} color={colors.textMuted} /> : null}
    </>
  );

  const rowStyle = [
    styles.row,
    divider ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator } : null,
  ];

  if (!onPress) {
    return (
      <View testID={testID} style={rowStyle} accessible accessibilityLabel={accessibilityLabel}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      android_ripple={{ color: 'rgba(35,39,47,0.08)' }}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, subtitle].filter(Boolean).join(', ')}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [
        rowStyle,
        pressed ? { backgroundColor: colors.surfaceMuted } : null,
      ]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  text: { flex: 1, gap: 2 },
});
