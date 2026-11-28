import { colors, type Palette } from './colors';

export * from './colors';
export * from './spacing';
export * from './typography';

/** Soft, cool, low-contrast elevation. */
export const shadows = {
  card: '0 2px 12px rgba(35, 45, 70, 0.06)',
  raised: '0 8px 24px rgba(35, 45, 70, 0.12)',
  hero: '0 12px 30px rgba(68, 102, 168, 0.28)',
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
