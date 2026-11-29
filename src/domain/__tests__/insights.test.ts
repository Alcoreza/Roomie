import { summarizeCategories, summarizeMeralco, summarizeMonth } from '../insights';
import type { Expense } from '../models';
import { splitExpenseEqually } from '../splitExpense';

function expense(
  id: string,
  paidAt: string,
  amount: number,
  extra: Partial<Expense> = {},
): Expense {
  return {
    id,
    roomId: 'room',
    payerMemberId: 'alex',
    category: 'meralco',
    splitMode: 'equal',
    amountCentavos: amount,
    currency: 'PHP',
    paidAt,
    status: 'active',
    shares: splitExpenseEqually(amount, ['alex', 'bea'], 'alex'),
    createdByMemberId: 'alex',
    createdAt: paidAt,
    ...extra,
  };
}

describe('summarizeMonth', () => {
  const now = new Date(2026, 10, 20);

  it('adds up this month only and ignores voided records', () => {
    const summary = summarizeMonth(
      [
        expense('a', new Date(2026, 10, 2).toISOString(), 40000),
        expense('b', new Date(2026, 10, 5).toISOString(), 10000, { category: 'water' }),
        expense('c', new Date(2026, 9, 28).toISOString(), 99900),
        expense('d', new Date(2026, 10, 8).toISOString(), 50000, { status: 'voided' }),
      ],
      'bea',
      now,
    );
    expect(summary).toEqual({
      totalCentavos: 50000,
      meralcoCentavos: 40000,
      myShareCentavos: 25000,
      expenseCount: 2,
    });
  });
});

describe('summarizeMeralco', () => {
  const now = new Date(2026, 10, 20);

  it('counts active loads this month and the usual gap between loads', () => {
    const summary = summarizeMeralco(
      [
        expense('a', new Date(2026, 10, 2).toISOString(), 40000),
        expense('b', new Date(2026, 10, 12).toISOString(), 30000),
        expense('c', new Date(2026, 9, 23).toISOString(), 20000),
        expense('d', new Date(2026, 10, 15).toISOString(), 50000, { status: 'voided' }),
        expense('e', new Date(2026, 10, 16).toISOString(), 10000, { category: 'water' }),
      ],
      now,
    );
    expect(summary.records.map((e) => e.id)).toEqual(['b', 'a', 'c']);
    expect(summary.monthTotalCentavos).toBe(70000);
    expect(summary.monthCount).toBe(2);
    expect(summary.averageDaysBetween).toBe(10);
  });

  it('has no gap with fewer than two loads', () => {
    expect(summarizeMeralco([expense('a', now.toISOString(), 100)], now).averageDaysBetween).toBe(
      null,
    );
  });
});

describe('summarizeCategories', () => {
  it('totals this month by category, largest first, without voided records', () => {
    const now = new Date(2026, 10, 20);
    const rows = summarizeCategories(
      [
        expense('a', new Date(2026, 10, 2).toISOString(), 40000),
        expense('b', new Date(2026, 10, 5).toISOString(), 10000, { category: 'water' }),
        expense('c', new Date(2026, 10, 6).toISOString(), 5000, { category: 'water' }),
        expense('d', new Date(2026, 10, 8).toISOString(), 90000, { status: 'voided' }),
        expense('e', new Date(2026, 9, 8).toISOString(), 90000, { category: 'rent' }),
      ],
      now,
    );
    expect(rows).toEqual([
      { category: 'meralco', totalCentavos: 40000, count: 1 },
      { category: 'water', totalCentavos: 15000, count: 2 },
    ]);
  });
});
