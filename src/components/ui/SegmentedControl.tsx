import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type LayoutRectangle } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { fonts, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { EASE_IN_OUT } from './motion';

export interface Segment<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

/**
 * Two or three peer views. A white pill slides to the chosen segment (expo-animation tab
 * indicator recipe: measured once, then transform + width on the UI thread, ease-in-out 250ms).
 */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  accessibilityLabel,
  testID,
}: {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  testID?: string;
}) {
  const colors = useColors();
  const [layouts, setLayouts] = useState<Partial<Record<T, LayoutRectangle>>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const ready = useSharedValue(0);

  useEffect(() => {
    const l = layouts[value];
    if (!l) return;
    // The first placement snaps; later changes glide.
    const animate = ready.get() === 1;
    const config = { duration: 250, easing: EASE_IN_OUT, reduceMotion: ReduceMotion.System };
    x.set(animate ? withTiming(l.x, config) : l.x);
    w.set(animate ? withTiming(l.width, config) : l.width);
    ready.set(1);
  }, [value, layouts, x, w, ready]);

  const pill = useAnimatedStyle(() => ({
    opacity: ready.get(),
    width: w.get(),
    transform: [{ translateX: x.get() }],
  }));

  return (
    <View
      style={[styles.track, { backgroundColor: colors.fill }]}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      testID={testID}>
      <Animated.View
        pointerEvents="none"
        style={[styles.pill, { backgroundColor: colors.surface }, pill]}
      />
      {segments.map((segment) => {
        const selected = segment.value === value;
        const tint = selected ? colors.text : colors.textSecondary;
        return (
          <Pressable
            key={segment.value}
            accessibilityRole="tab"
            accessibilityLabel={segment.label}
            accessibilityState={{ selected }}
            onLayout={(e) => {
              const layout = e.nativeEvent.layout;
              setLayouts((prev) => ({ ...prev, [segment.value]: layout }));
            }}
            onPress={() => {
              if (selected) return;
              if (Platform.OS === 'ios') void Haptics.selectionAsync();
              onChange(segment.value);
            }}
            style={styles.segment}
            testID={testID ? `${testID}-${segment.value}` : undefined}>
            {segment.icon ? <Icon name={segment.icon} size={16} color={tint} /> : null}
            <AppText
              variant="subhead"
              style={{ color: tint, fontFamily: selected ? fonts.bodyBold : fonts.bodyMedium }}>
              {segment.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const PAD = 3;

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: PAD,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  pill: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: 0,
    borderRadius: radius.md - PAD,
    borderCurve: 'continuous',
    boxShadow: '0 1px 3px rgba(35, 45, 70, 0.12)',
  },
  segment: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
  },
});
