import type { ReactNode } from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';

/**
 * Gentle entrance for screen sections: a short fade and rise, staggered by `index`.
 * Runs on the UI thread (Reanimated) and follows the system Reduce Motion setting, which turns
 * it into a plain appearance.
 */
export function Appear({
  children,
  index = 0,
  style,
}: {
  children: ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View
      style={style}
      entering={
        Platform.OS === 'web'
          ? undefined // web layout animations can leave content hidden; phones are the target
          : FadeInDown.duration(320)
              .delay(Math.min(index, 6) * 60)
              .reduceMotion(ReduceMotion.System)
      }>
      {children}
    </Animated.View>
  );
}
