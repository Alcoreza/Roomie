import {
  amountOwed,
  calculatePairwiseBalances,
  explainPairBalance,
  summarizeForMember,
} from '../calculateBalances';
import type { Expense, Settlement } from '../models';
import { splitExpenseEqually } from '../splitExpense';

const everyone = ['alex', 'bea', 'carlo', 'dana'];

function expense(
  id: string,
  payer: string,
  amount: number,
  participants = everyone,
  status: Expense['status'] = 'active',
): Expense {
  return {
    id,
    roomId: 'room',
    payerMemberId: payer,
    category: 'meralco',
    splitMode: 'equal',
    amountCentavos: amount,
    currency: 'PHP',
    paidAt: '2026-11-01T00:00:00.000Z',
    status,
    shares: splitExpenseEqually(amount, participants, payer),
    createdByMemberId: payer,
    createdAt: '2026-11-01T00:00:00.000Z',
  };
}

function settlement(
  id: string,
  from: string,
  to: string,
  amount: number,
  status: Settlement['status'] = 'active',
): Settlement {
  return {
    id,
    roomId: 'room',
    fromMemberId: from,
    toMemberId: to,
    amountCentavos: amount,
    method: 'cash',
    paidAt: '2026-11-05T00:00:00.000Z',
    status,
    createdByMemberId: from,
    createdAt: '2026-11-05T00:00:00.000Z',
  };
}

describe('calculatePairwiseBalances', () => {
  it('makes every non-payer owe the payer their share', () => {
    const balances = calculatePairwiseBalances([expense('e1', 'alex', 40000)], []);
    expect(balances).toHaveLength(3);
    for (const who of ['bea', 'carlo', 'dana']) {
      expect(amountOwed(balances, who, 'alex')).toBe(10000);
    }
    expect(summarizeForMember(balances, 'alex')).toEqual({ owesCentavos: 0, owedCentavos: 30000 });
    expect(summarizeForMember(balances, 'bea')).toEqual({ owesCentavos: 10000, owedCentavos: 0 });
  });

  it('nets debts between the same two people but never across three people', () => {
    const balances = calculatePairwiseBalances(
      [expense('e1', 'alex', 40000), expense('e2', 'bea', 20000)],
      [],
    );
    expect(amountOwed(balances, 'bea', 'alex')).toBe(5000);
    expect(amountOwed(balances, 'alex', 'bea')).toBe(0);
    expect(amountOwed(balances, 'carlo', 'alex')).toBe(10000);
    expect(amountOwed(balances, 'carlo', 'bea')).toBe(5000);
  });

  it('reduces debt with settlements', () => {
    const balances = calculatePairwiseBalances(
      [expense('e1', 'alex', 40000)],
      [settlement('s1', 'bea', 'alex', 4000), settlement('s2', 'carlo', 'alex', 10000)],
    );
    expect(amountOwed(balances, 'bea', 'alex')).toBe(6000);
    expect(amountOwed(balances, 'carlo', 'alex')).toBe(0);
    expect(balances.find((b) => b.debtorMemberId === 'carlo')).toBeUndefined();
  });

  it('turns an overpayment into credit the other way', () => {
    const balances = calculatePairwiseBalances(
      [expense('e1', 'alex', 40000)],
      [settlement('s1', 'bea', 'alex', 15000)],
    );
    expect(amountOwed(balances, 'alex', 'bea')).toBe(5000);
  });

  it('ignores voided expenses and voided settlements', () => {
    const balances = calculatePairwiseBalances(
      [expense('e1', 'alex', 40000), expense('e2', 'carlo', 99900, everyone, 'voided')],
      [settlement('s1', 'bea', 'alex', 10000, 'voided')],
    );
    expect(amountOwed(balances, 'bea', 'alex')).toBe(10000);
    expect(amountOwed(balances, 'alex', 'carlo')).toBe(0);
    expect(balances).toHaveLength(3);
  });

  it('returns nothing when everyone is settled up', () => {
    expect(calculatePairwiseBalances([], [])).toEqual([]);
    expect(
      calculatePairwiseBalances(
        [expense('e1', 'alex', 20000, ['alex', 'bea'])],
        [settlement('s1', 'bea', 'alex', 10000)],
      ),
    ).toEqual([]);
  });
});

describe('explainPairBalance', () => {
  it('lists each record that moved the balance between two people', () => {
    const items = explainPairBalance(
      [expense('e1', 'alex', 40000), expense('e2', 'bea', 20000)],
      [settlement('s1', 'bea', 'alex', 1000)],
      'bea',
      'alex',
    );
    const effects = Object.fromEntries(items.map((i) => [i.recordId, i.effectCentavos]));
    expect(effects).toEqual({ e1: 10000, e2: -5000, s1: -1000 });
  });
});
