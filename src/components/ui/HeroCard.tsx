import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, shadows, spacing, useColors } from '@/theme';

export interface HeroCardProps {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * The one solid accent panel on a screen (e.g. the latest Meralco load). A single deep blue,
 * no gradient or ornament; text on it uses `onHero` / `onHeroMuted`.
 */
export function HeroCard({
  children,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: HeroCardProps) {
  const colors = useColors();
  const base = [styles.card, { backgroundColor: colors.hero }, style];

  if (!onPress) {
    return (
      <View testID={testID} style={base}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [base, pressed ? styles.pressed : null]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.lg - 4,
    boxShadow: shadows.hero,
  },
  pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
});
