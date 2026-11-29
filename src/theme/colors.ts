import type { ExpenseCategory } from '@/domain/models';

/**
 * "Calm Daylight" palette (light theme only, by product decision 2026-11-28).
 * Crisp white and near-white surfaces, soft charcoal text (never pure black), a dusty-blue
 * primary and a calm teal accent that matches Rumi the mascot.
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

export const colors = {
  primary: '#4C6EA8',
  onPrimary: '#FFFFFF',
  primarySoft: '#E8EEF8',
  onPrimarySoft: '#2D4A7C',
  accent: '#2C6E6A',
  accentSoft: '#E3F3F1',
  background: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceMuted: '#F0F2F5',
  border: '#E2E6EC',
  separator: '#EDF0F4',
  text: '#23272F',
  textSecondary: '#545B67',
  textMuted: '#5E6573',
  positive: '#2A7050',
  positiveSoft: '#E6F4EC',
  negative: '#9A4C18',
  negativeSoft: '#FCEEE3',
  danger: '#B33A3A',
  dangerSoft: '#FBE7E5',
  onDanger: '#FFFFFF',
  skeleton: '#E9ECF1',
  overlay: 'rgba(30, 33, 40, 0.38)',
  toast: '#2B3140',
  onToast: '#FFFFFF',
  /** The one solid accent panel per screen (white text ≥8:1). */
  hero: '#2E4A7A',
  onHero: '#FFFFFF',
  /** Secondary text on the hero panel (tinted from the hue, not grey; ≥6:1). */
  onHeroMuted: '#C9D6EC',
  heroChip: 'rgba(255, 255, 255, 0.14)',
  /**
   * Calendar day tints, lightest to strongest, from the primary hue. Day numbers stay `text`
   * on every step (all pairs above 7:1).
   */
  heat: ['#E8EEF8', '#CFDCF1', '#B3C7E8'] as const,
  /** Neutral fill for secondary buttons and quiet controls. */
  fill: '#EEF1F5',
  category: {
    meralco: { bg: '#FDF0D2', fg: '#8A5A00' },
    water: { bg: '#DDEEF8', fg: '#1F5F86' },
    internet: { bg: '#ECE6F8', fg: '#5B3F94' },
    groceries: { bg: '#E3F0E2', fg: '#3C6B3A' },
    rent: { bg: '#F8E3E6', fg: '#8E3B4A' },
    other: { bg: '#ECEAE6', fg: '#5A5650' },
  } satisfies Record<ExpenseCategory, CategoryTint>,
} as const;

export type Palette = typeof colors;
