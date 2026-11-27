import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, shadows, spacing, useColors, useIsDark } from '@/theme';

export interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  tone?: 'default' | 'primary' | 'positive' | 'negative' | 'muted';
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** A grouped surface. Becomes a button when `onPress` is set. */
export function Card({
  children,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  tone = 'default',
  padded = true,
  style,
  testID,
}: CardProps) {
  const colors = useColors();
  const isDark = useIsDark();
  const backgroundColor = {
    default: colors.surface,
    primary: colors.primarySoft,
    positive: colors.positiveSoft,
    negative: colors.negativeSoft,
    muted: colors.surfaceMuted,
  }[tone];

  const base: StyleProp<ViewStyle> = [
    styles.card,
    padded ? styles.padded : null,
    {
      backgroundColor,
      // Light mode floats cards on a soft warm shadow; dark mode uses a faint outline instead.
      borderColor:
        tone === 'default' ? (isDark ? colors.separator : 'transparent') : backgroundColor,
      boxShadow: tone === 'default' && !isDark ? shadows.card : undefined,
    },
  ];

  if (!onPress) {
    return (
      <View testID={testID} style={[base, style]}>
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
      style={({ pressed }) => [base, pressed ? styles.pressed : null, style]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  padded: { padding: spacing.md + 2 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
});
