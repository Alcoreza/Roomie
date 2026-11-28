export type RumiState = 'idle' | 'waving' | 'sleeping' | 'happy';

export interface RumiMotionPlan {
  /** Slow scale "breath" loop. */
  breathe: boolean;
  /** Occasional blinks at random intervals. */
  blink: boolean;
  /** One short wave when Rumi first appears. */
  waveOnMount: boolean;
  /** A wave every few seconds (the `waving` state). */
  waveLoop: boolean;
  /** Floating "Z" while asleep. */
  sleepZ: boolean;
  /** Occasional glance left and right. */
  lookAround: boolean;
  /** A small hop when entering the happy state. */
  hop: boolean;
  /** Squash-and-bounce when tapped. */
  tapBounce: boolean;
}

/**
 * Pure description of which decorative animations run. Kept separate from the component so it
 * can be unit tested and so reduced-motion behaviour is explicit:
 * with Reduce Motion on, Rumi is static and only blinks (eyes stay closed while sleeping).
 */
export function getRumiMotionPlan(state: RumiState, reducedMotion: boolean): RumiMotionPlan {
  const sleeping = state === 'sleeping';
  if (reducedMotion) {
    return {
      breathe: false,
      blink: !sleeping,
      waveOnMount: false,
      waveLoop: false,
      sleepZ: false,
      lookAround: false,
      hop: false,
      tapBounce: false,
    };
  }
  return {
    breathe: true,
    blink: !sleeping,
    waveOnMount: state === 'idle' || state === 'waving',
    waveLoop: state === 'waving',
    sleepZ: sleeping,
    lookAround: state === 'idle',
    hop: state === 'happy',
    tapBounce: true,
  };
}
