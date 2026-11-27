import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, shadows, spacing, useColors, useIsDark } from '@/theme';

export interface HeroCardProps {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * The single highlighted card on a screen (e.g. the latest Meralco load). A soft blue-to-teal
 * gradient adds life without loud colour; all text on it uses `colors.onHero` (white, ≥4.5:1).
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
  const isDark = useIsDark();

  const body = (
    <LinearGradient
      colors={colors.heroGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}>
      {/* Two faint circles give the card some depth without adding noise. */}
      <View pointerEvents="none" style={[styles.orb, styles.orbLarge]} />
      <View pointerEvents="none" style={[styles.orb, styles.orbSmall]} />
      {children}
    </LinearGradient>
  );

  const outer = [styles.card, { boxShadow: isDark ? undefined : shadows.hero }, style];

  if (!onPress) {
    return (
      <View testID={testID} style={outer}>
        {body}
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
      style={({ pressed }) => [outer, pressed ? styles.pressed : null]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderCurve: 'continuous' },
  gradient: {
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg - 4,
    overflow: 'hidden',
  },
  orb: {
    position: 'absolute',
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  orbLarge: { width: 220, height: 220, top: -90, right: -70 },
  orbSmall: { width: 120, height: 120, bottom: -60, left: -30 },
  pressed: { opacity: 0.94, transform: [{ scale: 0.99 }] },
});
