import { useColorScheme } from 'react-native';

import { palettes, type Palette } from './colors';

export * from './colors';
export * from './spacing';
export * from './typography';

export const shadows = {
  card: '0 1px 2px rgba(16, 24, 40, 0.06)',
  raised: '0 6px 16px rgba(16, 24, 40, 0.12)',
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
