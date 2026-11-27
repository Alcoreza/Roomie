import { sumCentavos } from '../money';
import { splitExpenseEqually, SplitError } from '../splitExpense';

const members = ['alex', 'bea', 'carlo', 'dana'];

describe('splitExpenseEqually', () => {
  it('splits ₱400 among four into four ₱100 shares', () => {
    expect(splitExpenseEqually(40000, members, 'alex')).toEqual([
      { memberId: 'alex', amountCentavos: 10000 },
      { memberId: 'bea', amountCentavos: 10000 },
      { memberId: 'carlo', amountCentavos: 10000 },
      { memberId: 'dana', amountCentavos: 10000 },
    ]);
  });

  it('gives the centavo remainder to the payer so the sum is exact', () => {
    const shares = splitExpenseEqually(10000, ['alex', 'bea', 'carlo'], 'bea');
    expect(shares).toEqual([
      { memberId: 'alex', amountCentavos: 3333 },
      { memberId: 'bea', amountCentavos: 3334 },
      { memberId: 'carlo', amountCentavos: 3333 },
    ]);
    expect(sumCentavos(shares.map((s) => s.amountCentavos))).toBe(10000);
  });

  it('always sums exactly for awkward totals', () => {
    for (const total of [1, 2, 3, 7, 99, 101, 12345, 99999, 100000000]) {
      for (let n = 1; n <= 4; n += 1) {
        const ids = members.slice(0, n);
        const shares = splitExpenseEqually(total, ids, ids[n - 1]!);
        expect(sumCentavos(shares.map((s) => s.amountCentavos))).toBe(total);
      }
    }
  });

  it('works when the payer is the only participant', () => {
    expect(splitExpenseEqually(5000, ['alex'], 'alex')).toEqual([
      { memberId: 'alex', amountCentavos: 5000 },
    ]);
  });

  it('rejects a payer who is not in the split', () => {
    expect(() => splitExpenseEqually(40000, ['bea', 'carlo'], 'alex')).toThrow(
      expect.objectContaining({ code: 'payer_not_included' }),
    );
  });

  it('rejects an empty member list, duplicates and invalid totals', () => {
    expect(() => splitExpenseEqually(40000, [], 'alex')).toThrow(SplitError);
    expect(() => splitExpenseEqually(40000, ['alex', 'alex'], 'alex')).toThrow(
      expect.objectContaining({ code: 'duplicate_participant' }),
    );
    expect(() => splitExpenseEqually(0, members, 'alex')).toThrow(
      expect.objectContaining({ code: 'invalid_total' }),
    );
    expect(() => splitExpenseEqually(10.5, members, 'alex')).toThrow(
      expect.objectContaining({ code: 'invalid_total' }),
    );
  });
});
