import {
  buildCalendarEntries,
  dayKey,
  DEFAULT_CALENDAR_FILTERS,
  entriesInMonth,
  monthGrid,
  summarizeByDay,
} from '../calendar';
import type { Expense, Settlement } from '../models';
import { splitExpenseEqually } from '../splitExpense';

const at = (day: number, hour = 10) => new Date(2026, 10, day, hour).toISOString();

function expense(id: string, day: number, extra: Partial<Expense> = {}): Expense {
  return {
    id,
    roomId: 'room',
    payerMemberId: 'alex',
    category: 'water',
    splitMode: 'equal',
    amountCentavos: 1000,
    currency: 'PHP',
    paidAt: at(day),
    status: 'active',
    shares: splitExpenseEqually(1000, ['alex', 'bea'], 'alex'),
    createdByMemberId: 'alex',
    createdAt: at(day),
    ...extra,
  };
}

function settlement(id: string, day: number, extra: Partial<Settlement> = {}): Settlement {
  return {
    id,
    roomId: 'room',
    fromMemberId: 'bea',
    toMemberId: 'alex',
    amountCentavos: 500,
    method: 'gcash',
    paidAt: at(day, 12),
    status: 'active',
    createdByMemberId: 'bea',
    createdAt: at(day, 12),
    ...extra,
  };
}

const expenses = [
  expense('e1', 3),
  expense('e2', 3, {
    category: 'meralco',
    meralcoBilling: 'prepaid',
    payerMemberId: 'carlo',
    shares: [{ memberId: 'carlo', amountCentavos: 1000 }],
  }),
  expense('e3', 10, { status: 'voided' }),
];
const settlements = [settlement('s1', 3), settlement('s2', 20, { fromMemberId: 'carlo' })];

describe('room calendar', () => {
  it('merges expenses and payments, newest first', () => {
    const entries = buildCalendarEntries(expenses, settlements, DEFAULT_CALENDAR_FILTERS);
    expect(entries.map((e) => e.id)).toEqual(['s2', 'e3', 's1', 'e2', 'e1']);
  });

  it('filters by record type, category and person', () => {
    const only = (f: Partial<typeof DEFAULT_CALENDAR_FILTERS>) =>
      buildCalendarEntries(expenses, settlements, { ...DEFAULT_CALENDAR_FILTERS, ...f }).map(
        (e) => e.id,
      );
    expect(only({ kind: 'payments' })).toEqual(['s2', 's1']);
    expect(only({ kind: 'expenses' })).toEqual(['e3', 'e2', 'e1']);
    // A category hides payments, which have none.
    expect(only({ category: 'meralco' })).toEqual(['e2']);
    // A person sees what they paid, received, or share in.
    expect(only({ memberId: 'carlo' })).toEqual(['s2', 'e2']);
    expect(only({ memberId: 'bea' })).toEqual(['e3', 's1', 'e1']);
  });

  it('summarizes days and leaves voided money out of the total', () => {
    const entries = buildCalendarEntries(expenses, settlements, DEFAULT_CALENDAR_FILTERS);
    const days = summarizeByDay(entries);
    expect(days.get(dayKey(new Date(2026, 10, 3)))).toEqual({
      expenseCount: 2,
      paymentCount: 1,
      totalCentavos: 2500,
    });
    expect(days.get(dayKey(new Date(2026, 10, 10)))?.totalCentavos).toBe(0);
    expect(entriesInMonth(entries, 2026, 9)).toEqual([]);
  });

  it('builds a Sunday-first month grid with blanks around the month', () => {
    // November 2026 starts on a Sunday and has 30 days.
    const weeks = monthGrid(2026, 10);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]![0]!.getDate()).toBe(1);
    expect(weeks[4]![1]!.getDate()).toBe(30);
    expect(weeks[4]![2]).toBeNull();
    // February 2026 starts on a Sunday too and fits exactly four weeks.
    expect(monthGrid(2026, 1)).toHaveLength(4);
    expect(
      monthGrid(2026, 7)[0]!
        .slice(0, 6)
        .every((d) => d === null),
    ).toBe(true);
  });
});
