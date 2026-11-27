/** 8-point spacing scale (with a 4-point half step for tight UI). Name by size, not by use. */
export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Soft, generous corners for a calm look. */
export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  full: 9999,
} as const;

/** Minimum touch target (Apple HIG 44pt, Material 48dp). */
export const touchTarget = 48;

/** Screen edge padding used by every screen. */
export const screenPadding = 20;

/** Content is centered and capped on tablets and web. */
export const maxContentWidth = 640;
