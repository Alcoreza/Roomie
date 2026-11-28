import type {
  ActivityEvent,
  ActivityType,
  Expense,
  ExpenseCategory,
  MemberRole,
  MemberStatus,
  MeralcoBilling,
  PairwiseBalance,
  RecordStatus,
  Room,
  RoomInvite,
  RoomMember,
  Settlement,
  SettlementMethod,
  SplitMode,
} from '@/domain/models';

/** Database rows as PostgREST returns them (snake_case, bigint as number). */
export interface RoomRow {
  id: string;
  name: string;
  owner_user_id: string | null;
  created_at: string;
}

export interface MemberRow {
  id: string;
  room_id: string;
  user_id: string | null;
  display_name: string;
  role: MemberRole;
  status: MemberStatus;
  joined_at: string;
}

export interface ShareRow {
  member_id: string;
  amount_centavos: number;
}

export interface ExpenseRow {
  id: string;
  room_id: string;
  payer_member_id: string;
  category: ExpenseCategory;
  meralco_billing: MeralcoBilling | null;
  split_mode: SplitMode;
  amount_centavos: number;
  currency: 'PHP';
  paid_at: string;
  description: string | null;
  note: string | null;
  external_reference: string | null;
  status: RecordStatus;
  created_by_member_id: string;
  created_at: string;
  voided_at: string | null;
  voided_by_member_id: string | null;
  expense_shares?: ShareRow[];
}

export interface SettlementRow {
  id: string;
  room_id: string;
  from_member_id: string;
  to_member_id: string;
  amount_centavos: number;
  method: SettlementMethod;
  paid_at: string;
  note: string | null;
  status: RecordStatus;
  created_by_member_id: string;
  created_at: string;
  voided_at: string | null;
  voided_by_member_id: string | null;
}

export interface ActivityRow {
  id: string;
  room_id: string;
  actor_member_id: string;
  type: ActivityType;
  entity_id: string;
  amount_centavos: number | null;
  category: ExpenseCategory | null;
  counterpart_member_id: string | null;
  created_at: string;
}

export interface InviteRow {
  room_id: string;
  code: string;
  expires_at: string;
  max_uses: number;
  use_count: number;
}

export interface BalanceRow {
  debtor_member_id: string;
  creditor_member_id: string;
  amount_centavos: number;
}

export const EXPENSE_COLUMNS =
  'id, room_id, payer_member_id, category, meralco_billing, split_mode, amount_centavos, currency, paid_at, description, note, external_reference, status, created_by_member_id, created_at, voided_at, voided_by_member_id, expense_shares!expense_shares_expense_fkey(member_id, amount_centavos)';
export const SETTLEMENT_COLUMNS =
  'id, room_id, from_member_id, to_member_id, amount_centavos, method, paid_at, note, status, created_by_member_id, created_at, voided_at, voided_by_member_id';
export const MEMBER_COLUMNS = 'id, room_id, user_id, display_name, role, status, joined_at';
export const ROOM_COLUMNS = 'id, name, owner_user_id, created_at';
export const ACTIVITY_COLUMNS =
  'id, room_id, actor_member_id, type, entity_id, amount_centavos, category, counterpart_member_id, created_at';

// Postgres returns timestamps like "2026-11-28 10:00:00+00"; the app uses ISO-8601 UTC.
const iso = (value: string): string => new Date(value).toISOString();
const isoOrUndefined = (value: string | null): string | undefined =>
  value ? iso(value) : undefined;

export function toRoom(row: RoomRow): Room {
  return {
    id: row.id,
    name: row.name,
    // Null only if the creator deleted their account.
    ownerUserId: row.owner_user_id ?? '',
    createdAt: iso(row.created_at),
  };
}

export function toMember(row: MemberRow): RoomMember {
  return {
    id: row.id,
    roomId: row.room_id,
    userId: row.user_id ?? '',
    displayName: row.display_name,
    role: row.role,
    status: row.status,
    joinedAt: iso(row.joined_at),
  };
}

export function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    roomId: row.room_id,
    payerMemberId: row.payer_member_id,
    category: row.category,
    meralcoBilling: row.meralco_billing ?? undefined,
    splitMode: row.split_mode,
    amountCentavos: Number(row.amount_centavos),
    currency: 'PHP',
    paidAt: iso(row.paid_at),
    description: row.description ?? undefined,
    note: row.note ?? undefined,
    externalReference: row.external_reference ?? undefined,
    status: row.status,
    shares: (row.expense_shares ?? []).map((s) => ({
      memberId: s.member_id,
      amountCentavos: Number(s.amount_centavos),
    })),
    createdByMemberId: row.created_by_member_id,
    createdAt: iso(row.created_at),
    voidedAt: isoOrUndefined(row.voided_at),
    voidedByMemberId: row.voided_by_member_id ?? undefined,
  };
}

export function toSettlement(row: SettlementRow): Settlement {
  return {
    id: row.id,
    roomId: row.room_id,
    fromMemberId: row.from_member_id,
    toMemberId: row.to_member_id,
    amountCentavos: Number(row.amount_centavos),
    method: row.method,
    paidAt: iso(row.paid_at),
    note: row.note ?? undefined,
    status: row.status,
    createdByMemberId: row.created_by_member_id,
    createdAt: iso(row.created_at),
    voidedAt: isoOrUndefined(row.voided_at),
    voidedByMemberId: row.voided_by_member_id ?? undefined,
  };
}

export function toActivity(row: ActivityRow): ActivityEvent {
  const metadata: ActivityEvent['metadata'] = {};
  if (row.amount_centavos !== null) metadata.amountCentavos = Number(row.amount_centavos);
  if (row.category !== null) metadata.category = row.category;
  if (row.counterpart_member_id !== null) metadata.counterpartMemberId = row.counterpart_member_id;
  return {
    id: row.id,
    roomId: row.room_id,
    actorMemberId: row.actor_member_id,
    type: row.type,
    entityId: row.entity_id,
    metadata,
    createdAt: iso(row.created_at),
  };
}

export function toInvite(row: InviteRow): RoomInvite {
  return {
    roomId: row.room_id,
    code: row.code,
    expiresAt: iso(row.expires_at),
    maxUses: row.max_uses,
    useCount: row.use_count,
  };
}

/** Same order as calculatePairwiseBalances: largest first, then by member IDs. */
export function toBalances(rows: readonly BalanceRow[]): PairwiseBalance[] {
  return rows
    .map((r) => ({
      debtorMemberId: r.debtor_member_id,
      creditorMemberId: r.creditor_member_id,
      amountCentavos: Number(r.amount_centavos),
    }))
    .sort(
      (a, b) =>
        b.amountCentavos - a.amountCentavos ||
        a.debtorMemberId.localeCompare(b.debtorMemberId) ||
        a.creditorMemberId.localeCompare(b.creditorMemberId),
    );
}
