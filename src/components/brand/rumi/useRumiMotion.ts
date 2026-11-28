import { useCallback, useEffect, useRef } from 'react';
import {
  Easing,
  cancelAnimation,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { type RumiMotionPlan, type RumiState } from './motionPlan';
import { rumiTiming } from './tokens';

export interface RumiMotion {
  breath: SharedValue<number>; // 0..1
  blink: SharedValue<number>; // eye scaleY: 1 open, ~0.1 closed
  look: SharedValue<number>; // -1 left .. 1 right
  arm: SharedValue<number>; // right-arm rotation in degrees (0 = resting)
  squashX: SharedValue<number>;
  squashY: SharedValue<number>;
  hop: SharedValue<number>; // translateY in grid units (negative = up)
  z: SharedValue<number>; // 0..1 progress of the floating "Z"
  /** Squash-and-bounce reaction (tap). */
  bounce: () => void;
}

const breathEase = Easing.inOut(Easing.sin);
const springy = { damping: 9, stiffness: 220, mass: 0.6 };

function wave(arm: SharedValue<number>, swings = 2) {
  const steps: number[] = [withTiming(-140, { duration: 260, easing: Easing.out(Easing.quad) })];
  for (let i = 0; i < swings; i += 1) {
    steps.push(withTiming(-110, { duration: 170 }), withTiming(-150, { duration: 170 }));
  }
  steps.push(withTiming(0, { duration: 320, easing: Easing.inOut(Easing.quad) }));
  arm.set(withSequence(...steps));
}

/**
 * All of Rumi's animation state. Lives inside the mascot only. Loops run on the UI thread
 * (Reanimated) and stop whenever `active` is false (screen hidden or app in background).
 * Short one-off reactions (wave, stretch, hop, squash) are fine to run on demand.
 */
export function useRumiMotion(state: RumiState, plan: RumiMotionPlan, active: boolean): RumiMotion {
  const breath = useSharedValue(0);
  const blink = useSharedValue(1);
  const look = useSharedValue(0);
  const arm = useSharedValue(0);
  const squashX = useSharedValue(1);
  const squashY = useSharedValue(1);
  const hop = useSharedValue(0);
  const z = useSharedValue(0);
  const previousState = useRef<RumiState | null>(null);
  const wavedOnce = useRef(false);

  // Breathing loop.
  useEffect(() => {
    if (!plan.breathe || !active) {
      cancelAnimation(breath);
      breath.set(withTiming(0, { duration: 300 }));
      return;
    }
    const duration = state === 'sleeping' ? rumiTiming.breath * 1.4 : rumiTiming.breath;
    breath.set(withRepeat(withTiming(1, { duration, easing: breathEase }), -1, true));
    return () => cancelAnimation(breath);
  }, [plan.breathe, active, state, breath]);

  // Occasional blinks (JS timer schedules a short UI-thread animation).
  useEffect(() => {
    if (!plan.blink || !active) {
      blink.set(1);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const gap =
        rumiTiming.blinkMinGap + Math.random() * (rumiTiming.blinkMaxGap - rumiTiming.blinkMinGap);
      timer = setTimeout(() => {
        blink.set(
          withSequence(
            withTiming(0.1, { duration: rumiTiming.blinkClose }),
            withTiming(1, { duration: rumiTiming.blinkOpen }),
          ),
        );
        schedule();
      }, gap);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [plan.blink, active, blink]);

  // Occasional look left and right.
  useEffect(() => {
    if (!plan.lookAround || !active) {
      look.set(withTiming(0, { duration: 200 }));
      return;
    }
    const timer = setInterval(() => {
      look.set(
        withSequence(
          withTiming(-1, { duration: 260 }),
          withDelay(500, withTiming(1, { duration: 380 })),
          withDelay(500, withTiming(0, { duration: 260 })),
        ),
      );
    }, rumiTiming.lookEvery);
    return () => clearInterval(timer);
  }, [plan.lookAround, active, look]);

  // Wave on first appearance, plus a repeating wave for the `waving` state.
  useEffect(() => {
    if (!active) return;
    if (plan.waveOnMount && !wavedOnce.current) {
      wavedOnce.current = true;
      wave(arm);
    }
    if (!plan.waveLoop) return;
    const timer = setInterval(() => wave(arm), rumiTiming.waveEvery);
    return () => clearInterval(timer);
  }, [plan.waveOnMount, plan.waveLoop, active, arm]);

  // Floating "Z" while sleeping.
  useEffect(() => {
    if (!plan.sleepZ || !active) {
      cancelAnimation(z);
      z.set(0);
      return;
    }
    z.set(withRepeat(withTiming(1, { duration: rumiTiming.zLoop, easing: Easing.linear }), -1));
    return () => cancelAnimation(z);
  }, [plan.sleepZ, active, z]);

  // State transitions: wake-up stretch and happy hop.
  useEffect(() => {
    const previous = previousState.current;
    previousState.current = state;
    if (!plan.tapBounce) return; // reduced motion: no stretch or hop
    if (previous === 'sleeping' && state !== 'sleeping') {
      squashY.set(
        withSequence(
          withTiming(1.14, { duration: 380, easing: Easing.out(Easing.quad) }),
          withSpring(1, springy),
        ),
      );
      squashX.set(withSequence(withTiming(0.93, { duration: 380 }), withSpring(1, springy)));
      arm.set(withSequence(withTiming(-165, { duration: 380 }), withTiming(0, { duration: 420 })));
    }
    if (plan.hop && previous !== state) {
      hop.set(withSequence(withTiming(-8, { duration: 180 }), withSpring(0, springy)));
    }
  }, [state, plan.tapBounce, plan.hop, squashX, squashY, arm, hop]);

  const bounce = useCallback(() => {
    if (!plan.tapBounce) return;
    squashX.set(withSequence(withTiming(1.12, { duration: 90 }), withSpring(1, springy)));
    squashY.set(withSequence(withTiming(0.86, { duration: 90 }), withSpring(1, springy)));
    hop.set(withSequence(withDelay(90, withTiming(-6, { duration: 140 })), withSpring(0, springy)));
  }, [plan.tapBounce, squashX, squashY, hop]);

  return { breath, blink, look, arm, squashX, squashY, hop, z, bounce };
}
