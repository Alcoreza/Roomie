import { useColorScheme } from 'react-native';

import { palettes, type Palette } from './colors';

export * from './colors';
export * from './spacing';
export * from './typography';

/** Soft, warm, low-contrast elevation (light mode only; dark mode relies on surface tone). */
export const shadows = {
  card: '0 2px 10px rgba(60, 52, 40, 0.06)',
  raised: '0 8px 24px rgba(60, 52, 40, 0.12)',
  hero: '0 10px 28px rgba(70, 103, 159, 0.28)',
} as const;

export const motion = {
  fast: 150,
  base: 250,
  slow: 400,
} as const;

/** Current palette, following the device light/dark setting. */
export function useColors(): Palette {
  const scheme = useColorScheme();
  return scheme === 'dark' ? palettes.dark : palettes.light;
}

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}
