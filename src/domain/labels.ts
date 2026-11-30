import type {
  ActivityType,
  Expense,
  ExpenseCategory,
  MeralcoBilling,
  SettlementMethod,
  SplitMode,
} from './models';

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  meralco: 'Meralco',
  water: 'Water',
  internet: 'Internet',
  groceries: 'Groceries & supplies',
  rent: 'Rent',
  other: 'Other',
};

/** Title for an expense: the description of an "other" expense, else the category name. */
export function expenseTitle(expense: Pick<Expense, 'category' | 'description'>): string {
  return (expense.category === 'other' && expense.description) || CATEGORY_LABELS[expense.category];
}

/** One-word names for tight spots such as filter buttons. */
export const CATEGORY_SHORT_LABELS: Record<ExpenseCategory, string> = {
  meralco: 'Meralco',
  water: 'Water',
  internet: 'Internet',
  groceries: 'Groceries',
  rent: 'Rent',
  other: 'Other',
};

export const BILLING_LABELS: Record<MeralcoBilling, string> = {
  prepaid: 'Prepaid',
  postpaid: 'Postpaid',
};

export const SPLIT_MODE_LABELS: Record<SplitMode, string> = {
  equal: 'Split',
  none: 'No split',
};

/** Short description such as "Prepaid · No split (own turn)" or "Postpaid · Split". */
export function describeSharing(expense: Pick<Expense, 'meralcoBilling' | 'splitMode'>): string {
  const sharing = expense.splitMode === 'none' ? 'No split (own turn)' : 'Split';
  return expense.meralcoBilling
    ? `${BILLING_LABELS[expense.meralcoBilling]} · ${sharing}`
    : sharing;
}

export const METHOD_LABELS: Record<SettlementMethod, string> = {
  cash: 'Cash',
  gcash: 'GCash',
  maya: 'Maya',
  bank: 'Bank transfer',
  other: 'Other',
};

/** History filter groups (FRONTEND_ARCHITECTURE.md §11). */
export type HistoryFilter = 'all' | 'meralco' | 'utilities' | 'other';

export const HISTORY_FILTERS: readonly { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'meralco', label: 'Meralco' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'other', label: 'Other' },
];

export function matchesHistoryFilter(category: ExpenseCategory, filter: HistoryFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'meralco':
      return category === 'meralco';
    case 'utilities':
      return category === 'water' || category === 'internet';
    case 'other':
      return category === 'groceries' || category === 'rent' || category === 'other';
  }
}

export const ACTIVITY_VERBS: Record<ActivityType, string> = {
  room_created: 'created the room',
  member_joined: 'joined the room',
  expense_created: 'added',
  expense_voided: 'voided',
  settlement_recorded: 'recorded a payment',
  settlement_voided: 'voided a payment',
  invite_regenerated: 'made a new invite code',
};

/** Name shown for someone who deleted their account (set by the server, kept in history). */
export const DELETED_MEMBER_NAME = 'Former roommate';
