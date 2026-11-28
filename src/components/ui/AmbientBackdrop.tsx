import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useScreenActive } from '@/hooks/useScreenActive';
import { colors } from '@/theme';

/**
 * Soft pastel shapes that drift very slowly behind a screen header. Decorative only:
 * transform-only animation on the UI thread, paused when the screen is hidden or the app is
 * in the background, and static when Reduce Motion is on.
 */
export function AmbientBackdrop({ height = 340 }: { height?: number }) {
  const reduced = useReducedMotion();
  const active = useScreenActive();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reduced || !active) {
      cancelAnimation(drift);
      return;
    }
    drift.set(
      withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
    return () => cancelAnimation(drift);
  }, [reduced, active, drift]);

  const blobA = useAnimatedStyle(() => ({
    transform: [{ translateX: drift.get() * 24 }, { translateY: drift.get() * 10 }],
  }));
  const blobB = useAnimatedStyle(() => ({
    transform: [{ translateX: drift.get() * -18 }, { translateY: drift.get() * 14 }],
  }));
  const blobC = useAnimatedStyle(() => ({
    transform: [{ translateY: drift.get() * -12 }, { scale: 1 + drift.get() * 0.06 }],
  }));

  return (
    <View
      pointerEvents="none"
      style={[styles.root, { height }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.blob, { backgroundColor: colors.blobs[0] }, styles.a, blobA]} />
      <Animated.View style={[styles.blob, { backgroundColor: colors.blobs[1] }, styles.b, blobB]} />
      <Animated.View style={[styles.blob, { backgroundColor: colors.blobs[2] }, styles.c, blobC]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: 9999, opacity: 0.75 },
  a: { width: 260, height: 260, top: -110, left: -80 },
  b: { width: 220, height: 220, top: -60, right: -90 },
  c: { width: 160, height: 160, top: 150, left: '45%', opacity: 0.5 },
});
