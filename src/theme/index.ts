import { colors, type Palette } from './colors';

export * from './colors';
export * from './spacing';
export * from './typography';

/** Flat by default. Elevation is reserved for the hero panel and floating UI (toasts, sheets). */
export const shadows = {
  card: '0 1px 2px rgba(35, 45, 70, 0.04)',
  raised: '0 8px 24px rgba(35, 45, 70, 0.12)',
  hero: '0 8px 20px rgba(46, 74, 122, 0.18)',
} as const;

export const motion = {
  fast: 150,
  base: 250,
  slow: 400,
} as const;

/**
 * The app uses one light theme only (product decision 2026-11-28). This hook stays so
 * components read colours in one place, and a theme switch can return later if needed.
 */
export function useColors(): Palette {
  return colors;
}
