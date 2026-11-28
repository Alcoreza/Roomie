/**
 * Domain models shared by every layer. IDs are opaque strings, money is integer centavos,
 * and dates are ISO-8601 UTC strings rendered in the device's local time zone.
 */
export type ID = string;
export type ISODateTime = string;
export type MoneyCentavos = number;

export type ExpenseCategory = 'meralco' | 'water' | 'internet' | 'groceries' | 'rent' | 'other';

export const EXPENSE_CATEGORIES: readonly ExpenseCategory[] = [
  'meralco',
  'water',
  'internet',
  'groceries',
  'rent',
  'other',
];

/** How Meralco is paid: prepaid load top-ups or a monthly postpaid bill. */
export type MeralcoBilling = 'prepaid' | 'postpaid';

/**
 * How an expense is shared.
 * - `equal`: split equally among the chosen roommates (debts are created).
 * - `none`: the payer covers it alone, e.g. their turn in a prepaid load rotation (no debts).
 */
export type SplitMode = 'equal' | 'none';

export type SettlementMethod = 'cash' | 'gcash' | 'maya' | 'bank' | 'other';

export const SETTLEMENT_METHODS: readonly SettlementMethod[] = [
  'cash',
  'gcash',
  'maya',
  'bank',
  'other',
];

export interface User {
  id: ID;
  displayName: string;
  email: string;
}

export interface Room {
  id: ID;
  name: string;
  ownerUserId: ID;
  createdAt: ISODateTime;
}

export type MemberRole = 'owner' | 'member';
export type MemberStatus = 'active' | 'left' | 'removed';

export interface RoomMember {
  id: ID;
  roomId: ID;
  userId: ID;
  displayName: string;
  role: MemberRole;
  status: MemberStatus;
  joinedAt: ISODateTime;
}

export interface ExpenseShare {
  memberId: ID;
  amountCentavos: MoneyCentavos;
}

export type RecordStatus = 'active' | 'voided';

export interface Expense {
  id: ID;
  roomId: ID;
  payerMemberId: ID;
  category: ExpenseCategory;
  /** Only for Meralco expenses. */
  meralcoBilling?: MeralcoBilling;
  splitMode: SplitMode;
  amountCentavos: MoneyCentavos;
  currency: 'PHP';
  paidAt: ISODateTime;
  /** What it was for. Required for "other" expenses and absent for every other category. */
  description?: string;
  note?: string;
  externalReference?: string;
  status: RecordStatus;
  /** Snapshot taken when the expense was created. Never recalculated afterwards. */
  shares: ExpenseShare[];
  createdByMemberId: ID;
  createdAt: ISODateTime;
  voidedAt?: ISODateTime;
  voidedByMemberId?: ID;
}

export interface Settlement {
  id: ID;
  roomId: ID;
  fromMemberId: ID;
  toMemberId: ID;
  amountCentavos: MoneyCentavos;
  method: SettlementMethod;
  paidAt: ISODateTime;
  note?: string;
  status: RecordStatus;
  createdByMemberId: ID;
  createdAt: ISODateTime;
  voidedAt?: ISODateTime;
  voidedByMemberId?: ID;
}

export interface PairwiseBalance {
  debtorMemberId: ID;
  creditorMemberId: ID;
  amountCentavos: MoneyCentavos;
}

export interface RoomInvite {
  roomId: ID;
  /** Short join code shown to the owner. The future backend stores only a hash of it. */
  code: string;
  expiresAt: ISODateTime;
  maxUses: number;
  useCount: number;
}

export type ActivityType =
  | 'room_created'
  | 'member_joined'
  | 'expense_created'
  | 'expense_voided'
  | 'settlement_recorded'
  | 'settlement_voided'
  | 'invite_regenerated';

export interface ActivityEvent {
  id: ID;
  roomId: ID;
  actorMemberId: ID;
  type: ActivityType;
  entityId: ID;
  /** Safe, non-sensitive snapshot used to render the feed without extra lookups. */
  metadata: {
    amountCentavos?: MoneyCentavos;
    category?: ExpenseCategory;
    counterpartMemberId?: ID;
  };
  createdAt: ISODateTime;
}

export interface CreateExpenseInput {
  roomId: ID;
  payerMemberId: ID;
  category: ExpenseCategory;
  meralcoBilling?: MeralcoBilling;
  splitMode: SplitMode;
  amountCentavos: MoneyCentavos;
  paidAt: ISODateTime;
  /** Ignored when `splitMode` is `none` (the payer is the only share). */
  participantMemberIds: ID[];
  /** Required when `category` is `other`; ignored otherwise. */
  description?: string;
  note?: string;
  externalReference?: string;
  /** The member recording the expense (the signed-in user). */
  createdByMemberId: ID;
  /** Lets the backend reject accidental duplicate submissions. */
  idempotencyKey: string;
}

export interface CreateSettlementInput {
  roomId: ID;
  fromMemberId: ID;
  toMemberId: ID;
  amountCentavos: MoneyCentavos;
  method: SettlementMethod;
  paidAt: ISODateTime;
  note?: string;
  createdByMemberId: ID;
  idempotencyKey: string;
}
