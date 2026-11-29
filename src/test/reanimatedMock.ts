/**
 * Minimal Reanimated stand-in for Jest. The official mock currently fails to load with
 * Reanimated 4 + Worklets under jest-expo, so tests use this tiny version: animations jump
 * straight to their final value and animated components render as plain views.
 */

const RN = jest.requireActual<typeof import('react-native')>('react-native');

const identity = <T>(value: T) => value;
const finalValue = (...args: any[]) => {
  const last = args.find((a) => typeof a === 'number');
  return last ?? 0;
};

function sharedValue<T>(initial: T) {
  let current = initial;
  return {
    get: () => current,
    set: (next: T | ((v: T) => T)) => {
      current = typeof next === 'function' ? (next as (v: T) => T)(current) : next;
    },
    get value() {
      return current;
    },
    set value(next: T) {
      current = next;
    },
  };
}

/** Builder used by entering/exiting presets such as FadeInDown.duration(300).delay(60). */
const layoutBuilder: any = new Proxy(
  {},
  {
    get: () => () => layoutBuilder,
  },
);

const Easing = new Proxy(
  {},
  {
    get:
      () =>
      (..._args: any[]) =>
        identity,
  },
);

export const reanimatedMock = {
  __esModule: true,
  default: {
    View: RN.View,
    Text: RN.Text,
    ScrollView: RN.ScrollView,
    createAnimatedComponent: identity,
  },
  useSharedValue: (initial: unknown) => {
    const { useRef } = jest.requireActual<typeof import('react')>('react');
    const ref = useRef<ReturnType<typeof sharedValue> | null>(null);
    if (!ref.current) ref.current = sharedValue(initial);
    return ref.current;
  },
  useAnimatedStyle: (fn: () => object) => fn(),
  useDerivedValue: (fn: () => unknown) => sharedValue(fn()),
  useReducedMotion: () => false,
  withTiming: finalValue,
  withSpring: finalValue,
  withDelay: (_delay: number, value: unknown) => value,
  withSequence: (...values: unknown[]) => values[values.length - 1],
  withRepeat: (value: unknown) => value,
  cancelAnimation: () => undefined,
  interpolate: (_value: number, _input: number[], output: number[]) => output[0],
  Easing,
  ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
  FadeIn: layoutBuilder,
  FadeInDown: layoutBuilder,
  FadeInUp: layoutBuilder,
  FadeOut: layoutBuilder,
  FadeOutDown: layoutBuilder,
  ZoomIn: layoutBuilder,
  FadeInLeft: layoutBuilder,
  FadeInRight: layoutBuilder,
  LinearTransition: layoutBuilder,
  cubicBezier: () => 'ease-out',
};
