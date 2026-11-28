import { summarizeMonth } from '../insights';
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
