import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';
import Svg, { Ellipse, G, Path } from 'react-native-svg';

import { useScreenActive } from '@/hooks/useScreenActive';
import { fonts } from '@/theme';

import { getRumiMotionPlan, type RumiState } from './motionPlan';
import { RUMI_STROKE, rumiColors as C, rumiPivots } from './tokens';
import { useRumiMotion } from './useRumiMotion';

/**
 * Rumi, the MyRoomie mascot: a small soft bean with a cream face and a tiny roof cap.
 * Purely decorative and fully local: no images, no data, no backend.
 *
 * Usage from any screen:
 *
 *   import { Rumi } from '@/components/brand/rumi';
 *   <Rumi size={96} state="waving" />                 // greets once, then waves now and then
 *   <Rumi size={72} />                                // idle: breathes, blinks, glances around
 *   <Rumi state="sleeping" />                         // closed eyes and a floating "Z"
 *   <Rumi state="happy" interactive onPress={...} />  // tap for a squash-and-bounce
 *
 * Motion respects the system Reduce Motion setting (static, blinking only) and pauses while the
 * screen is hidden or the app is in the background.
 */
export interface RumiProps {
  size?: number;
  state?: RumiState;
  /** Makes Rumi tappable with a squash-and-bounce reaction. */
  interactive?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const VIEWBOX = '0 0 100 100';

export function Rumi({
  size = 96,
  state = 'idle',
  interactive = false,
  onPress,
  style,
  testID = 'rumi',
}: RumiProps) {
  const reducedMotion = useReducedMotion();
  const active = useScreenActive();
  const plan = getRumiMotionPlan(state, reducedMotion);
  const m = useRumiMotion(state, plan, active);
  const unit = size / 100;

  const bodyStyle = useAnimatedStyle(() => {
    const breath = m.breath.get();
    return {
      transform: [
        { translateY: m.hop.get() * unit },
        { scaleX: m.squashX.get() * (1 - 0.012 * breath) },
        { scaleY: m.squashY.get() * (1 + 0.03 * breath) },
      ],
    };
  });
  const eyesStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: m.look.get() * 2.2 * unit }, { scaleY: m.blink.get() }],
  }));
  const armStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${m.arm.get()}deg` }],
  }));
  const zStyle = useAnimatedStyle(() => {
    const p = m.z.get();
    return {
      opacity: interpolate(p, [0, 0.2, 0.75, 1], [0, 1, 1, 0]),
      transform: [{ translateY: -14 * unit * p }, { translateX: 6 * unit * p }],
    };
  });

  const canvas = { width: size, height: size };
  const layer = [StyleSheet.absoluteFill, canvas];

  const figure = (
    <View style={canvas} testID={testID} accessibilityElementsHidden={!interactive}>
      {/* Invisible marker so tests and tools can read the current state. */}
      <View testID={`${testID}-state-${state}`} style={styles.marker} />
      {/* Ground shadow (static) */}
      <Svg style={layer} viewBox={VIEWBOX}>
        <Ellipse cx={50} cy={94} rx={24} ry={3.6} fill={C.shadow} />
      </Svg>

      <Animated.View style={[layer, { transformOrigin: rumiPivots.body }, bodyStyle]}>
        <Svg style={layer} viewBox={VIEWBOX}>
          <Feet />
          <LeftArm />
          <Body />
          <Mouth state={state} />
          {state === 'sleeping' ? <ClosedEyes /> : null}
          {state === 'happy' ? <HappyEyes /> : null}
        </Svg>

        {state === 'sleeping' || state === 'happy' ? null : (
          <Animated.View
            style={[layer, { transformOrigin: rumiPivots.eyes }, eyesStyle]}
            testID={`${testID}-eyes-open`}>
            <Svg style={layer} viewBox={VIEWBOX}>
              <OpenEyes />
            </Svg>
          </Animated.View>
        )}

        <Animated.View style={[layer, { transformOrigin: rumiPivots.rightArm }, armStyle]}>
          <Svg style={layer} viewBox={VIEWBOX}>
            <RightArm />
          </Svg>
        </Animated.View>
      </Animated.View>

      {state === 'sleeping' ? (
        <Animated.View
          style={[styles.z, { left: size * 0.72, top: size * 0.12 }, zStyle]}
          testID={`${testID}-z`}>
          <Text
            allowFontScaling={false}
            style={{ fontFamily: fonts.heading, fontSize: size * 0.16, color: C.z }}>
            z
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );

  if (!interactive) {
    return (
      <View
        style={[canvas, style]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {figure}
      </View>
    );
  }
  return (
    <Pressable
      style={[canvas, style]}
      accessibilityRole="button"
      accessibilityLabel="Rumi, the MyRoomie mascot"
      accessibilityHint="Plays a small bounce"
      hitSlop={8}
      onPress={() => {
        m.bounce();
        onPress?.();
      }}>
      {figure}
    </Pressable>
  );
}

const stroke = { stroke: C.outline, strokeWidth: RUMI_STROKE, strokeLinejoin: 'round' as const };

function Feet() {
  return (
    <G>
      <Ellipse cx={40} cy={88.5} rx={7.5} ry={4} fill={C.bodyShade} {...stroke} />
      <Ellipse cx={60} cy={88.5} rx={7.5} ry={4} fill={C.bodyShade} {...stroke} />
    </G>
  );
}

function Arm({ d }: { d: string }) {
  return (
    <G>
      <Path d={d} stroke={C.outline} strokeWidth={8.5} strokeLinecap="round" fill="none" />
      <Path d={d} stroke={C.body} strokeWidth={4} strokeLinecap="round" fill="none" />
    </G>
  );
}

function LeftArm() {
  return <Arm d="M25 60 Q18 66 18.5 72" />;
}

function RightArm() {
  return <Arm d="M75 60 Q82 66 81.5 72" />;
}

function Body() {
  return (
    <G>
      {/* Bean-shaped body */}
      <Path
        d="M50 22 C68 22 80 36 80 56 C80 75 67 88 50 88 C33 88 20 75 20 56 C20 36 32 22 50 22 Z"
        fill={C.body}
        {...stroke}
      />
      {/* Cream face area */}
      <Ellipse cx={50} cy={58} rx={20} ry={16} fill={C.face} />
      {/* Cheeks */}
      <Ellipse cx={37.5} cy={63} rx={3.4} ry={2.1} fill={C.cheek} opacity={0.75} />
      <Ellipse cx={62.5} cy={63} rx={3.4} ry={2.1} fill={C.cheek} opacity={0.75} />
      {/* Tiny roof-shaped cap, a nod to rooms and dorm life */}
      <Path d="M39 27 L51 14.5 L63 27 Z" fill={C.cap} {...stroke} />
      <Path
        d="M44.5 26 L51 19.5 L57.5 26"
        stroke={C.capShade}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </G>
  );
}

function OpenEyes() {
  return (
    <G>
      <Ellipse cx={43} cy={55} rx={2.6} ry={3.1} fill={C.eye} />
      <Ellipse cx={57} cy={55} rx={2.6} ry={3.1} fill={C.eye} />
      <Ellipse cx={43.8} cy={54} rx={0.8} ry={0.8} fill="#FFFFFF" />
      <Ellipse cx={57.8} cy={54} rx={0.8} ry={0.8} fill="#FFFFFF" />
    </G>
  );
}

function ClosedEyes() {
  const eye = { stroke: C.eye, strokeWidth: 2, strokeLinecap: 'round' as const, fill: 'none' };
  return (
    <G>
      <Path d="M40 55.5 Q43 58 46 55.5" {...eye} />
      <Path d="M54 55.5 Q57 58 60 55.5" {...eye} />
    </G>
  );
}

function HappyEyes() {
  const eye = { stroke: C.eye, strokeWidth: 2, strokeLinecap: 'round' as const, fill: 'none' };
  return (
    <G>
      <Path d="M40 56.5 Q43 52.5 46 56.5" {...eye} />
      <Path d="M54 56.5 Q57 52.5 60 56.5" {...eye} />
    </G>
  );
}

function Mouth({ state }: { state: RumiState }) {
  if (state === 'happy') {
    return <Path d="M45.5 62 Q50 69 54.5 62 Z" fill={C.eye} strokeLinejoin="round" />;
  }
  if (state === 'sleeping') {
    return <Ellipse cx={50} cy={64} rx={1.6} ry={1.2} fill={C.eye} />;
  }
  return (
    <Path
      d="M46.5 63 Q50 66 53.5 63"
      stroke={C.eye}
      strokeWidth={1.8}
      strokeLinecap="round"
      fill="none"
    />
  );
}

const styles = StyleSheet.create({
  z: { position: 'absolute' },
  marker: { position: 'absolute', width: 0, height: 0 },
});
