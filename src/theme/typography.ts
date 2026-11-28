import type { TextStyle } from 'react-native';

/**
 * Type pairing "Soft Rounded" (ui-ux-pro-max): Nunito for headings (rounded, friendly) and
 * Nunito Sans for body text (calm and very readable). Fonts are bundled per weight, so the
 * weight is chosen with `fontFamily` and `fontWeight` is left out (otherwise iOS fakes it).
 *
 * Sizes follow a gentle mobile ramp with generous line height (about 1.5 for body text) to
 * keep reading relaxed. Text still scales with the phone's font size setting.
 */
export const fonts = {
  heading: 'Nunito_800ExtraBold',
  headingBold: 'Nunito_700Bold',
  body: 'NunitoSans_400Regular',
  bodyMedium: 'NunitoSans_600SemiBold',
  bodyBold: 'NunitoSans_700Bold',
} as const;

export const typography = {
  display: { fontFamily: fonts.heading, fontSize: 32, lineHeight: 40, letterSpacing: -0.3 },
  title: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 34, letterSpacing: -0.2 },
  title2: { fontFamily: fonts.headingBold, fontSize: 20, lineHeight: 28 },
  headline: { fontFamily: fonts.headingBold, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 24 },
  callout: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  subhead: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  footnote: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  caption: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  /** Large money figures: rounded heading face with tabular digits. */
  amount: { fontFamily: fonts.heading, fontSize: 36, lineHeight: 44, letterSpacing: -0.5 },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

/** Money and numbers line up in columns. */
export const tabularNumbers: TextStyle = { fontVariant: ['tabular-nums'] };
