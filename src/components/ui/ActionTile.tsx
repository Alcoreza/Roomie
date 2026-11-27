import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { fonts, radius, shadows, spacing, touchTarget, useColors, useIsDark } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export interface ActionTileProps {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** Icon colour (uses the `fg` of a category tint). */
  tint: { bg: string; fg: string };
  testID?: string;
}

/** A clean quick-action tile: an outline icon above a short label. */
export function ActionTile({ label, icon, onPress, tint, testID }: ActionTileProps) {
  const colors = useColors();
  const isDark = useIsDark();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        if (Platform.OS !== 'web') void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: colors.surface,
          borderColor: isDark ? colors.separator : 'transparent',
          boxShadow: isDark ? undefined : shadows.card,
        },
        pressed ? styles.pressed : null,
      ]}>
      <Icon name={icon} size={26} color={tint.fg} />
      <AppText variant="footnote" align="center" style={styles.label} numberOfLines={2}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: touchTarget + 48,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  label: { fontFamily: fonts.bodyMedium },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
});
