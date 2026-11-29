import { useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { CSS_EASE_OUT } from './motion';

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  /** Applied to the part that scales (background, radius, padding). */
  style?: StyleProp<ViewStyle>;
  /** Applied to the touch area around it. */
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Press feedback for button-like controls: a 3% scale on press-in over 120ms (expo-animation
 * press recipe). It runs as a Reanimated CSS transition on the UI thread. With reduce motion on,
 * it dims instead of scaling.
 */
export function PressableScale({
  children,
  style,
  containerStyle,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableScaleProps) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  const feedback = pressed && !disabled;
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      pressRetentionOffset={16}
      onPressIn={(e) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      style={containerStyle}>
      <Animated.View
        style={[
          style,
          {
            transform: [{ scale: feedback && !reduced ? 0.97 : 1 }],
            opacity: feedback && reduced ? 0.7 : 1,
            transitionProperty: ['transform', 'opacity'],
            transitionDuration: 120,
            transitionTimingFunction: CSS_EASE_OUT,
          },
        ]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
