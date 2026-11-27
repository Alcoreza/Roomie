import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { radius, spacing, useColors } from '@/theme';

/** A placeholder block that gently pulses (static when Reduce Motion is on). */
export function SkeletonBlock({
  width = '100%',
  height = 16,
  rounded = radius.sm,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  rounded?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const [opacity] = useState(() => new Animated.Value(0.6));

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || cancelled) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.6, duration: 700, useNativeDriver: true }),
        ]),
      );
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [opacity]);

  return (
    <Animated.View
      style={[
        { width, height, borderRadius: rounded, backgroundColor: colors.skeleton, opacity },
        style,
      ]}
    />
  );
}

/** Generic card-shaped skeleton. `lines` controls the number of text rows. */
export function LoadingSkeleton({
  lines = 3,
  testID,
  label = 'Loading',
}: {
  lines?: number;
  testID?: string;
  label?: string;
}) {
  const colors = useColors();
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.separator }]}>
      <View style={styles.header}>
        <SkeletonBlock width={40} height={40} rounded={radius.md} />
        <View style={styles.headerText}>
          <SkeletonBlock width="55%" height={14} />
          <SkeletonBlock width="35%" height={12} />
        </View>
      </View>
      {Array.from({ length: Math.max(0, lines - 1) }, (_, i) => (
        <SkeletonBlock key={i} width={i % 2 === 0 ? '90%' : '70%'} height={12} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerText: { flex: 1, gap: spacing.xs },
});
