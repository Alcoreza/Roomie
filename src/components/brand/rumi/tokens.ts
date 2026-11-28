/**
 * Rumi design tokens. Rumi keeps the same colours everywhere so it stays recognisable.
 * All geometry lives on a 100 × 100 grid; the component scales it to any `size`.
 */
export const rumiColors = {
  body: '#9ED9CF', // soft teal
  bodyShade: '#86CBC0',
  outline: '#2F5B5E', // one consistent outline colour
  face: '#FFF7EA', // cream face area
  cap: '#B9A8EA', // light-purple roof cap
  capShade: '#A08DDB',
  cheek: '#F2B2AA',
  eye: '#26363A',
  shadow: 'rgba(35, 45, 70, 0.12)',
  z: '#6F86B8',
} as const;

/** Outline width in grid units (≈2.4% of the size): reads cleanly from 32pt to 200pt. */
export const RUMI_STROKE = 2.4;

/** Pivot points (percent of the canvas) used as transform origins for moving parts. */
export const rumiPivots = {
  body: '50% 90%', // breathing and squash grow from the feet
  eyes: '50% 55%',
  rightArm: '76% 60%', // shoulder
} as const;

/** Timings (ms). Slow, calm loops; short, snappy reactions. */
export const rumiTiming = {
  breath: 2400,
  blinkClose: 80,
  blinkOpen: 120,
  blinkMinGap: 2800,
  blinkMaxGap: 5600,
  lookEvery: 8000,
  waveEvery: 5200,
  zLoop: 2600,
} as const;
