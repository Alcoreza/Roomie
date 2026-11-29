import type { Expense, ID, MoneyCentavos } from './models';

export interface MonthSummary {
  /** All active shared spending recorded this month. */
  totalCentavos: MoneyCentavos;
  /** Active Meralco spending this month (loads and bills). */
  meralcoCentavos: MoneyCentavos;
  /** The member's own shares of this month's active expenses. */
  myShareCentavos: MoneyCentavos;
  expenseCount: number;
}

/** Same calendar month in the device's local time zone. */
export function isSameMonth(iso: string, now: Date): boolean {
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

/** Pure summary for the Home "This month" cards. Voided expenses are ignored. */
export function summarizeMonth(
  expenses: readonly Expense[],
  memberId: ID | undefined,
  now: Date = new Date(),
): MonthSummary {
  let totalCentavos = 0;
  let meralcoCentavos = 0;
  let myShareCentavos = 0;
  let expenseCount = 0;
  for (const e of expenses) {
    if (e.status !== 'active' || !isSameMonth(e.paidAt, now)) continue;
    expenseCount += 1;
    totalCentavos += e.amountCentavos;
    if (e.category === 'meralco') meralcoCentavos += e.amountCentavos;
    if (memberId) {
      myShareCentavos += e.shares.find((s) => s.memberId === memberId)?.amountCentavos ?? 0;
    }
  }
  return { totalCentavos, meralcoCentavos, myShareCentavos, expenseCount };
}

/** "November 2026" style label used for history group headers. */
const monthFormat = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' });
export function monthLabel(iso: string): string {
  return monthFormat.format(new Date(iso));
}

export interface MeralcoSummary {
  /** Active Meralco loads and bills, newest first. */
  records: Expense[];
  monthTotalCentavos: MoneyCentavos;
  monthCount: number;
  /** Average days between the last few active loads; null with fewer than two. */
  averageDaysBetween: number | null;
}

/** Meralco page numbers. Voided records are left out of every figure. */
export function summarizeMeralco(
  expenses: readonly Expense[],
  now: Date = new Date(),
): MeralcoSummary {
  const records = expenses
    .filter((e) => e.category === 'meralco' && e.status === 'active')
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  let monthTotalCentavos = 0;
  let monthCount = 0;
  for (const e of records) {
    if (!isSameMonth(e.paidAt, now)) continue;
    monthTotalCentavos += e.amountCentavos;
    monthCount += 1;
  }
  const recent = records.slice(0, 6);
  let averageDaysBetween: number | null = null;
  if (recent.length >= 2) {
    const span =
      new Date(recent[0]!.paidAt).getTime() - new Date(recent[recent.length - 1]!.paidAt).getTime();
    averageDaysBetween = Math.max(1, Math.round(span / 86_400_000 / (recent.length - 1)));
  }
  return { records, monthTotalCentavos, monthCount, averageDaysBetween };
}

export interface CategoryTotal {
  category: Expense['category'];
  totalCentavos: MoneyCentavos;
  count: number;
}

/** This month's active spending by category, largest first. */
export function summarizeCategories(
  expenses: readonly Expense[],
  now: Date = new Date(),
): CategoryTotal[] {
  const totals = new Map<Expense['category'], CategoryTotal>();
  for (const e of expenses) {
    if (e.status !== 'active' || !isSameMonth(e.paidAt, now)) continue;
    const row = totals.get(e.category) ?? { category: e.category, totalCentavos: 0, count: 0 };
    row.totalCentavos += e.amountCentavos;
    row.count += 1;
    totals.set(e.category, row);
  }
  return [...totals.values()].sort((a, b) => b.totalCentavos - a.totalCentavos);
}
