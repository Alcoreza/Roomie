/**
 * Colour tokens. One primary colour, neutral surfaces, and two money colours:
 * - `positive` (green) is used ONLY for money owed to the current user.
 * - `negative` (warm orange) is used for money the current user owes.
 * - `danger` (red) is for destructive actions and errors.
 * Meaning is never carried by colour alone: every coloured amount also has a text label.
 *
 * Text/background pairs were chosen for at least 4.5:1 contrast (WCAG AA).
 */
export interface Palette {
  primary: string;
  onPrimary: string;
  primarySoft: string;
  onPrimarySoft: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  separator: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  positive: string;
  positiveSoft: string;
  negative: string;
  negativeSoft: string;
  danger: string;
  dangerSoft: string;
  onDanger: string;
  skeleton: string;
  overlay: string;
  toast: string;
  onToast: string;
}

const light: Palette = {
  primary: '#2F54D0',
  onPrimary: '#FFFFFF',
  primarySoft: '#E8EDFB',
  onPrimarySoft: '#1F3A99',
  background: '#F5F6F8',
  surface: '#FFFFFF',
  surfaceMuted: '#ECEEF2',
  border: '#D5DAE3',
  separator: '#E3E6EC',
  text: '#121722',
  textSecondary: '#454D5E',
  textMuted: '#5F6778',
  positive: '#16714A',
  positiveSoft: '#E2F3E9',
  negative: '#A8430A',
  negativeSoft: '#FCEBDD',
  danger: '#B42323',
  dangerSoft: '#FBE4E4',
  onDanger: '#FFFFFF',
  skeleton: '#E3E6EC',
  overlay: 'rgba(10, 14, 22, 0.45)',
  toast: '#1B2130',
  onToast: '#FFFFFF',
};

const dark: Palette = {
  primary: '#8FA6FF',
  onPrimary: '#0B1330',
  primarySoft: '#1E2747',
  onPrimarySoft: '#C9D4FF',
  background: '#0E1116',
  surface: '#171B22',
  surfaceMuted: '#20252E',
  border: '#343B48',
  separator: '#272D38',
  text: '#F2F4F8',
  textSecondary: '#BCC3D0',
  textMuted: '#9AA2B2',
  positive: '#55C891',
  positiveSoft: '#12301F',
  negative: '#F2A764',
  negativeSoft: '#3A2414',
  danger: '#F27A7A',
  dangerSoft: '#3B1717',
  onDanger: '#1A0606',
  skeleton: '#262C37',
  overlay: 'rgba(0, 0, 0, 0.6)',
  toast: '#E9ECF2',
  onToast: '#121722',
};

export const palettes = { light, dark } as const;
export type ColorSchemeName = keyof typeof palettes;
