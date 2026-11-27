import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

/**
 * "Roomie", the MyRoomie mascot: a small, soft house with a friendly face and a little
 * lightning bolt for Meralco. Drawn as vector art so it is crisp at any size, works in Expo Go
 * and needs no image files. Front-facing idle pose on a square canvas.
 *
 * Moods: happy (default), wave (greeting), calm (settled up / nothing to do), worried (errors).
 * Idle motion is a slow, gentle bob (plus a sway when waving). It stops when the system
 * Reduce Motion setting is on.
 */
export type MascotMood = 'happy' | 'wave' | 'calm' | 'worried';

const C = {
  roof: '#46679F',
  roofShade: '#3B5A8E',
  body: '#F4EFE6',
  bodyEdge: '#D9CFC0',
  chimney: '#3F7A8C',
  ink: '#2B2F38',
  cheek: '#F1A9A0',
  bolt: '#F2B544',
  boltEdge: '#C98F1E',
  window: '#CFE0F2',
  shadow: 'rgba(40, 36, 30, 0.14)',
};

export interface MascotProps {
  size?: number;
  mood?: MascotMood;
  /** Set false for static placements (e.g. inside lists). */
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Mascot({ size = 120, mood = 'happy', animated = true, style }: MascotProps) {
  const reduceMotion = useReducedMotion();
  const bob = useSharedValue(0);
  const sway = useSharedValue(0);
  const moving = animated && !reduceMotion;

  useEffect(() => {
    if (!moving) {
      bob.value = 0;
      sway.value = 0;
      return;
    }
    bob.value = withRepeat(
      withSequence(
        withTiming(-1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
    );
    if (mood === 'wave') {
      sway.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 600, easing: Easing.inOut(Easing.quad) }),
          withTiming(-1, { duration: 600, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        true,
      );
    }
    return () => {
      cancelAnimation(bob);
      cancelAnimation(sway);
    };
  }, [moving, mood, bob, sway]);

  const motionStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bob.value * size * 0.035 }, { rotate: `${sway.value * 4}deg` }],
  }));

  return (
    <View
      style={[{ width: size, height: size }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {/* Ground shadow stays still while the body bobs. */}
      <Svg width={size} height={size} viewBox="0 0 120 120" style={{ position: 'absolute' }}>
        <Ellipse cx={60} cy={110} rx={30} ry={5} fill={C.shadow} />
      </Svg>
      <Animated.View style={[{ width: size, height: size }, motionStyle]}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <MascotBody mood={mood} />
        </Svg>
      </Animated.View>
    </View>
  );
}

function MascotBody({ mood }: { mood: MascotMood }) {
  return (
    <G>
      {/* Chimney */}
      <Rect x={78} y={20} width={11} height={20} rx={3} fill={C.chimney} />

      {/* Body */}
      <Rect
        x={24}
        y={46}
        width={72}
        height={58}
        rx={18}
        fill={C.body}
        stroke={C.bodyEdge}
        strokeWidth={2}
      />

      {/* Arms */}
      <Path
        d="M26 78 Q16 82 18 92"
        stroke={C.bodyEdge}
        strokeWidth={7}
        strokeLinecap="round"
        fill="none"
      />
      {mood === 'wave' ? (
        <Path
          d="M94 74 Q106 66 104 54"
          stroke={C.bodyEdge}
          strokeWidth={7}
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <Path
          d="M94 78 Q104 82 102 92"
          stroke={C.bodyEdge}
          strokeWidth={7}
          strokeLinecap="round"
          fill="none"
        />
      )}

      {/* Roof: a soft, rounded triangle with a light halo so it reads on blue backgrounds */}
      <Path
        d="M18 54 L60 18 L102 54 Z"
        fill="none"
        stroke="rgba(255, 255, 255, 0.55)"
        strokeWidth={15}
        strokeLinejoin="round"
      />
      <Path
        d="M18 54 L60 18 L102 54 Z"
        fill={C.roof}
        stroke={C.roof}
        strokeWidth={10}
        strokeLinejoin="round"
      />
      <Path
        d="M30 52 L60 27 L90 52"
        stroke={C.roofShade}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity={0.5}
      />
      {/* Attic window */}
      <Circle cx={60} cy={40} r={6} fill={C.window} />

      <Face mood={mood} />

      {/* Meralco bolt badge */}
      <Path
        d="M61 90 L55.5 98 L59.5 98 L57.5 104 L64.5 95.5 L60.5 95.5 L62.5 90 Z"
        fill={C.bolt}
        stroke={C.boltEdge}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
    </G>
  );
}

function Face({ mood }: { mood: MascotMood }) {
  return (
    <G>
      {/* Cheeks */}
      <Ellipse cx={40} cy={79} rx={6} ry={3.6} fill={C.cheek} opacity={0.7} />
      <Ellipse cx={80} cy={79} rx={6} ry={3.6} fill={C.cheek} opacity={0.7} />

      {mood === 'calm' ? (
        <G>
          <Path
            d="M43 70 Q48 74 53 70"
            stroke={C.ink}
            strokeWidth={2.6}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d="M67 70 Q72 74 77 70"
            stroke={C.ink}
            strokeWidth={2.6}
            strokeLinecap="round"
            fill="none"
          />
        </G>
      ) : (
        <G>
          <Ellipse cx={48} cy={70} rx={4.2} ry={5} fill={C.ink} />
          <Ellipse cx={72} cy={70} rx={4.2} ry={5} fill={C.ink} />
          <Circle cx={49.4} cy={68.2} r={1.4} fill="#FFFFFF" />
          <Circle cx={73.4} cy={68.2} r={1.4} fill="#FFFFFF" />
        </G>
      )}

      {mood === 'worried' ? (
        <G>
          <Path d="M42 61 L52 63" stroke={C.ink} strokeWidth={2.2} strokeLinecap="round" />
          <Path d="M78 61 L68 63" stroke={C.ink} strokeWidth={2.2} strokeLinecap="round" />
          <Ellipse cx={60} cy={82} rx={3.4} ry={2.8} fill={C.ink} />
        </G>
      ) : (
        <Path
          d={mood === 'calm' ? 'M55 80 Q60 83 65 80' : 'M53 79 Q60 86 67 79'}
          stroke={C.ink}
          strokeWidth={2.6}
          strokeLinecap="round"
          fill="none"
        />
      )}
    </G>
  );
}
