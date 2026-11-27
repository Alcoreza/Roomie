import { formatPHP, MAX_AMOUNT_CENTAVOS, parsePesoInput, sanitizePesoTyping } from '../money';

describe('formatPHP', () => {
  it('formats centavos with peso sign, grouping and two decimals', () => {
    expect(formatPHP(40000)).toBe('₱400.00');
    expect(formatPHP(123456789)).toBe('₱1,234,567.89');
    expect(formatPHP(5)).toBe('₱0.05');
    expect(formatPHP(0)).toBe('₱0.00');
  });

  it('handles negative, signed and compact output', () => {
    expect(formatPHP(-3334)).toBe('-₱33.34');
    expect(formatPHP(2500, { signed: true })).toBe('+₱25.00');
    expect(formatPHP(10000, { compact: true })).toBe('₱100');
    expect(formatPHP(10050, { compact: true })).toBe('₱100.50');
  });

  it('rejects non-integer input instead of rounding silently', () => {
    expect(() => formatPHP(10.5)).toThrow(TypeError);
    expect(() => formatPHP(Number.NaN)).toThrow(TypeError);
  });
});

describe('parsePesoInput', () => {
  it('converts typed pesos to integer centavos without floating point', () => {
    expect(parsePesoInput('400')).toBe(40000);
    expect(parsePesoInput('400.5')).toBe(40050);
    expect(parsePesoInput('0.10')).toBe(10);
    expect(parsePesoInput('1,234.56')).toBe(123456);
    expect(parsePesoInput('₱ 99.99')).toBe(9999);
    expect(parsePesoInput('1.15')).toBe(115);
    expect(parsePesoInput('4.35')).toBe(435);
  });

  it('rejects invalid input', () => {
    for (const bad of ['', 'abc', '1.234', '-5', '1..2', '.', '1e5', '12a']) {
      expect(parsePesoInput(bad)).toBeNull();
    }
  });

  it('allows the maximum and refuses absurd lengths', () => {
    expect(parsePesoInput('1000000')).toBe(MAX_AMOUNT_CENTAVOS);
    expect(parsePesoInput('9999999999999999')).toBeNull();
  });
});

describe('sanitizePesoTyping', () => {
  it('keeps one dot and at most two decimals', () => {
    expect(sanitizePesoTyping('12.345')).toBe('12.34');
    expect(sanitizePesoTyping('1.2.3')).toBe('1.23');
    expect(sanitizePesoTyping('₱1,000')).toBe('1000');
  });
});
