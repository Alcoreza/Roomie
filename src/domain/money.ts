import type { MoneyCentavos } from './models';

/** Largest single amount accepted in the app: ₱1,000,000.00. */
export const MAX_AMOUNT_CENTAVOS: MoneyCentavos = 100_000_000;

export function isValidCentavos(value: unknown): value is MoneyCentavos {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export interface FormatPHPOptions {
  /** Show a leading "+" for positive amounts. */
  signed?: boolean;
  /** Omit ".00" for whole pesos (used in compact chips only). */
  compact?: boolean;
}

/**
 * The only place that turns centavos into a peso string. Integer arithmetic only.
 * formatPHP(40000) === "₱400.00"
 */
export function formatPHP(centavos: MoneyCentavos, options: FormatPHPOptions = {}): string {
  if (!isValidCentavos(centavos)) {
    throw new TypeError(`formatPHP expects integer centavos, received ${String(centavos)}`);
  }
  const negative = centavos < 0;
  const abs = Math.abs(centavos);
  const pesos = Math.floor(abs / 100);
  const cents = abs % 100;
  const fraction = options.compact && cents === 0 ? '' : `.${String(cents).padStart(2, '0')}`;
  const body = `₱${groupThousands(String(pesos))}${fraction}`;
  if (negative) return `-${body}`;
  if (options.signed && centavos > 0) return `+${body}`;
  return body;
}

/** Plain amount without the currency sign, e.g. for an input's initial value: "1234.50". */
export function centavosToInputString(centavos: MoneyCentavos): string {
  const pesos = Math.floor(Math.abs(centavos) / 100);
  const cents = Math.abs(centavos) % 100;
  return `${centavos < 0 ? '-' : ''}${pesos}.${String(cents).padStart(2, '0')}`;
}

const PESO_INPUT = /^\d+(\.\d{0,2})?$/;

/**
 * Converts what a person typed into integer centavos without floating point.
 * Accepts "400", "400.5", "1,234.56", "₱ 99.99". Returns null when the text is not a valid
 * non-negative amount with at most two decimal places.
 */
export function parsePesoInput(raw: string): MoneyCentavos | null {
  const cleaned = raw.replace(/[₱,\s]/g, '');
  if (cleaned === '' || !PESO_INPUT.test(cleaned)) return null;
  const [whole = '0', fraction = ''] = cleaned.split('.');
  // Guard against absurdly long input before converting.
  if (whole.replace(/^0+/, '').length > 12) return null;
  const centavos = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/** Keeps only characters that can form an amount while the person types. */
export function sanitizePesoTyping(raw: string): string {
  let text = raw.replace(/[^\d.]/g, '');
  const firstDot = text.indexOf('.');
  if (firstDot !== -1) {
    text = text.slice(0, firstDot + 1) + text.slice(firstDot + 1).replace(/\./g, '');
    const [whole, fraction = ''] = text.split('.');
    text = `${whole}.${fraction.slice(0, 2)}`;
  }
  return text.slice(0, 13);
}

export function sumCentavos(values: readonly MoneyCentavos[]): MoneyCentavos {
  return values.reduce((total, value) => total + value, 0);
}
