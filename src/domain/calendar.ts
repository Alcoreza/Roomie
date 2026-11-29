import type { Expense, ExpenseCategory, ID, Settlement } from './models';

/** One record on the room calendar: an expense someone paid, or a payment between roommates. */
export type CalendarEntry =
  | { kind: 'expense'; id: ID; at: string; amountCentavos: number; expense: Expense }
  | { kind: 'settlement'; id: ID; at: string; amountCentavos: number; settlement: Settlement };

export type CalendarKindFilter = 'all' | 'expenses' | 'payments';

export interface CalendarFilters {
  kind: CalendarKindFilter;
  /** Only applies to expenses. */
  category: ExpenseCategory | 'all';
  /** Records this member paid, received, or has a share in. */
  memberId: ID | 'all';
}

export const DEFAULT_CALENDAR_FILTERS: CalendarFilters = {
  kind: 'all',
  category: 'all',
  memberId: 'all',
};

/** Local-time day key such as "2026-11-28". */
export function dayKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

function involves(entry: CalendarEntry, memberId: ID): boolean {
  if (entry.kind === 'expense') {
    const e = entry.expense;
    return e.payerMemberId === memberId || e.shares.some((s) => s.memberId === memberId);
  }
  return entry.settlement.fromMemberId === memberId || entry.settlement.toMemberId === memberId;
}

/** Expenses and payments in one list, newest first, after the filters are applied. */
export function buildCalendarEntries(
  expenses: readonly Expense[],
  settlements: readonly Settlement[],
  filters: CalendarFilters,
): CalendarEntry[] {
  const entries: CalendarEntry[] = [];
  if (filters.kind !== 'payments') {
    for (const e of expenses) {
      if (filters.category !== 'all' && e.category !== filters.category) continue;
      entries.push({
        kind: 'expense',
        id: e.id,
        at: e.paidAt,
        amountCentavos: e.amountCentavos,
        expense: e,
      });
    }
  }
  // A category filter only makes sense for expenses, so it hides payments.
  if (filters.kind !== 'expenses' && filters.category === 'all') {
    for (const s of settlements) {
      entries.push({
        kind: 'settlement',
        id: s.id,
        at: s.paidAt,
        amountCentavos: s.amountCentavos,
        settlement: s,
      });
    }
  }
  return entries
    .filter((entry) => filters.memberId === 'all' || involves(entry, filters.memberId))
    .sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
}

export interface DaySummary {
  expenseCount: number;
  paymentCount: number;
  /** Active (not voided) money recorded that day. */
  totalCentavos: number;
}

/** Per-day counts for the month grid's markers. */
export function summarizeByDay(entries: readonly CalendarEntry[]): Map<string, DaySummary> {
  const days = new Map<string, DaySummary>();
  for (const entry of entries) {
    const key = dayKey(new Date(entry.at));
    const day = days.get(key) ?? { expenseCount: 0, paymentCount: 0, totalCentavos: 0 };
    if (entry.kind === 'expense') day.expenseCount += 1;
    else day.paymentCount += 1;
    const status = entry.kind === 'expense' ? entry.expense.status : entry.settlement.status;
    if (status === 'active') day.totalCentavos += entry.amountCentavos;
    days.set(key, day);
  }
  return days;
}

/** Entries that fall in the given local month. */
export function entriesInMonth(
  entries: readonly CalendarEntry[],
  year: number,
  month: number,
): CalendarEntry[] {
  return entries.filter((entry) => {
    const d = new Date(entry.at);
    return d.getFullYear() === year && d.getMonth() === month;
  });
}

/**
 * Weeks of a month, Sunday first. Days outside the month are `null` so the grid keeps its
 * columns without showing the neighbouring months.
 */
export function monthGrid(year: number, month: number): (Date | null)[][] {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: first.getDay() }, () => null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(new Date(year, month, day));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
