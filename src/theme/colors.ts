import type { ExpenseCategory } from '@/domain/models';

/**
 * "Calm Dusk" palette: warm cream surfaces, a dusty-blue primary, soft charcoal text (never
 * pure black) and gentle pastel tints per expense category. Dark mode uses a soft ink
 * background instead of pure black to reduce glare.
 *
 * Meaning rules (FRONTEND_ARCHITECTURE.md §12):
 * - `positive` (green) is used ONLY for money owed to the current user.
 * - `negative` (warm amber-orange) is used for money the current user owes.
 * - `danger` (muted red) is for destructive actions and errors.
 * Meaning is never carried by colour alone: amounts always have a text label too.
 *
 * Every text/background pair used together was checked for at least 4.5:1 contrast.
 */
export interface CategoryTint {
  bg: string;
  fg: string;
}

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
  /** Two-stop gradient for the one hero card per screen (white text on top). */
  heroGradient: readonly [string, string];
  onHero: string;
  heroChip: string;
  /** Soft shadow colour used for elevation in light mode. */
  shadow: string;
  category: Record<ExpenseCategory, CategoryTint>;
}

const light: Palette = {
  primary: '#4C6EA8',
  onPrimary: '#FFFFFF',
  primarySoft: '#E6ECF7',
  onPrimarySoft: '#2D4A7C',
  background: '#F6F4EF',
  surface: '#FFFFFF',
  surfaceMuted: '#EFECE5',
  border: '#E0DBD1',
  separator: '#ECE8E0',
  text: '#23272F',
  textSecondary: '#545B67',
  textMuted: '#5E6573',
  positive: '#2A7050',
  positiveSoft: '#E3F1E8',
  negative: '#9A4C18',
  negativeSoft: '#FBEADD',
  danger: '#B33A3A',
  dangerSoft: '#F9E3E1',
  onDanger: '#FFFFFF',
  skeleton: '#E9E5DD',
  overlay: 'rgba(30, 33, 40, 0.40)',
  toast: '#2B3140',
  onToast: '#FFFFFF',
  heroGradient: ['#46679F', '#3F7A8C'],
  onHero: '#FFFFFF',
  heroChip: 'rgba(255, 255, 255, 0.18)',
  shadow: 'rgba(60, 52, 40, 0.08)',
  category: {
    meralco: { bg: '#FDF0D2', fg: '#8A5A00' },
    water: { bg: '#DDEEF8', fg: '#1F5F86' },
    internet: { bg: '#ECE6F8', fg: '#5B3F94' },
    groceries: { bg: '#E3F0E2', fg: '#3C6B3A' },
    rent: { bg: '#F8E3E6', fg: '#8E3B4A' },
    other: { bg: '#ECEAE6', fg: '#5A5650' },
  },
};

const dark: Palette = {
  primary: '#9DB4E0',
  onPrimary: '#14213A',
  primarySoft: '#253247',
  onPrimarySoft: '#CAD7F0',
  background: '#14171D',
  surface: '#1C2028',
  surfaceMuted: '#252A33',
  border: '#323845',
  separator: '#2A2F39',
  text: '#ECEEF2',
  textSecondary: '#BCC2CD',
  textMuted: '#9AA1AE',
  positive: '#7CCB9F',
  positiveSoft: '#1B3327',
  negative: '#EDB07E',
  negativeSoft: '#3A2A1E',
  danger: '#EE8F8F',
  dangerSoft: '#3B2020',
  onDanger: '#1A0606',
  skeleton: '#262B35',
  overlay: 'rgba(0, 0, 0, 0.55)',
  toast: '#E6E9EF',
  onToast: '#1C2028',
  heroGradient: ['#34507F', '#2F5E6E'],
  onHero: '#FFFFFF',
  heroChip: 'rgba(255, 255, 255, 0.14)',
  shadow: 'rgba(0, 0, 0, 0)',
  category: {
    meralco: { bg: '#3B2F14', fg: '#F3CD7A' },
    water: { bg: '#16303F', fg: '#9CCBEA' },
    internet: { bg: '#2A2340', fg: '#C6B3EE' },
    groceries: { bg: '#1E3020', fg: '#A8D4A3' },
    rent: { bg: '#3A1F26', fg: '#EDB0BC' },
    other: { bg: '#2A2826', fg: '#C9C4BC' },
  },
};

export const palettes = { light, dark } as const;
export type ColorSchemeName = keyof typeof palettes;
