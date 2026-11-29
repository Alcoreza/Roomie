import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { CSS_EASE_OUT, EASE_OUT, motion } from './motion';
import { PressableScale } from './PressableScale';

export type RemindState = 'idle' | 'sending' | 'sent';

export interface RemindButtonProps {
  state: RemindState;
  onPress: () => void;
  /** Screen reader label, e.g. "Remind Fe about ₱450.00". */
  accessibilityLabel: string;
  testID?: string;
}

/**
 * A compact pill: "Remind" with a bell, then "Reminded" with a check once sent. The bell
 * gives a short ring when tapped, the colours cross-fade and the check pops in. With reduce
 * motion on, only the colours change.
 */
export function RemindButton({ state, onPress, accessibilityLabel, testID }: RemindButtonProps) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const ring = useSharedValue(0);
  const sent = state === 'sent';

  useEffect(() => {
    if (state !== 'sending' || reduced) return;
    const t = { duration: 90, easing: EASE_OUT };
    ring.value = withSequence(
      withTiming(-14, t),
      withTiming(12, t),
      withTiming(-8, t),
      withTiming(0, { duration: 140, easing: EASE_OUT }),
    );
  }, [state, reduced, ring]);

  const bellStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${ring.value}deg` }] }));

  const fg = sent ? colors.positive : colors.onPrimarySoft;
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={sent ? `${accessibilityLabel}. Reminded` : accessibilityLabel}
      accessibilityHint={sent ? 'You can remind again tomorrow' : 'Sends a notification'}
      accessibilityState={{ disabled: state !== 'idle', busy: state === 'sending' }}
      disabled={state !== 'idle'}
      onPress={onPress}
      hitSlop={8}>
      <Animated.View
        style={[
          styles.pill,
          {
            backgroundColor: sent ? colors.positiveSoft : colors.primarySoft,
            transitionProperty: 'backgroundColor',
            transitionDuration: 220,
            transitionTimingFunction: CSS_EASE_OUT,
          },
        ]}>
        <Animated.View layout={motion.reflow} style={styles.content}>
          {sent ? (
            <Animated.View key="check" entering={motion.pop}>
              <Icon name="check" size={16} weight="semibold" color={fg} />
            </Animated.View>
          ) : state === 'sending' && reduced ? (
            <ActivityIndicator size="small" color={fg} accessibilityElementsHidden />
          ) : (
            <Animated.View key="bell" style={bellStyle}>
              <Icon name="bell" size={16} weight="semibold" color={fg} />
            </Animated.View>
          )}
          <Animated.View key={sent ? 'sent' : 'idle'} entering={motion.fadeIn}>
            <AppText variant="caption" style={{ color: fg }}>
              {sent ? 'Reminded' : 'Remind'}
            </AppText>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 36,
    borderRadius: radius.full,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
