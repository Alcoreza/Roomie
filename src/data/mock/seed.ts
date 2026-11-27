import type {
  ActivityEvent,
  Expense,
  ExpenseCategory,
  ID,
  Room,
  RoomInvite,
  RoomMember,
  Settlement,
  User,
} from '@/domain/models';
import { splitExpenseEqually } from '@/domain/splitExpense';

/**
 * Seeded demo data: one room with four roommates, three Meralco top-ups, other expenses
 * (one voided), and one partial settlement. A second room exists so "join by code" can be
 * tried. All names and emails are fictional; example.com addresses never receive mail.
 */

export interface MockDatabase {
  users: User[];
  rooms: Room[];
  members: RoomMember[];
  invites: RoomInvite[];
  expenses: Expense[];
  settlements: Settlement[];
  activity: ActivityEvent[];
}

export const SEED_IDS = {
  users: {
    alex: '8f3c2a10-5b7e-4c1d-9a62-0b1e4d7f9a01',
    bea: '1d7e9b44-2c6a-4f8e-8b13-6a9c0e5d2b02',
    carlo: 'c4a81f2e-9d3b-47a6-b5e0-3f2d8c1a6e03',
    dana: '5e2b7c9d-0a4f-4b81-9c37-d6e1f0a2b804',
    ella: 'a9d04e6b-7f21-4c3e-8d5a-1b6c9e0f3a05',
  },
  rooms: {
    narra: '3b9f1c6e-8a2d-4e57-b0c4-9d1e7a3f5c10',
    acacia: '7c2e5a9b-1f4d-4b6a-8e03-5d9c2b7a1e20',
  },
  members: {
    alex: 'm-6a1f3c9e-2b7d-4e58-a1c0-8f3d5b9e7a31',
    bea: 'm-2d8b4f1a-9c3e-4a67-b2d5-1e7f9c3a5b32',
    carlo: 'm-9e3c7a2d-5f1b-48c6-9d0e-3a5b7f1c9d33',
    dana: 'm-4f1d9b3e-7a2c-4d85-8e1f-6b3a9c5d7e34',
    ella: 'm-8b5e2c7f-3d9a-4f16-a7b2-9c4e1d6f3a35',
  },
  joinCodes: {
    narra: 'NARRA3',
    acacia: 'ACAC24',
  },
} as const;

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

export function createSeedDatabase(now: Date = new Date()): MockDatabase {
  const at = (offsetMs: number) => new Date(now.getTime() - offsetMs).toISOString();
  const { users: U, rooms: R, members: M } = SEED_IDS;

  const users: User[] = [
    { id: U.alex, displayName: 'Alex Santos', email: 'alex@example.com' },
    { id: U.bea, displayName: 'Bea Reyes', email: 'bea@example.com' },
    { id: U.carlo, displayName: 'Carlo Mendoza', email: 'carlo@example.com' },
    { id: U.dana, displayName: 'Dana Cruz', email: 'dana@example.com' },
    { id: U.ella, displayName: 'Ella Garcia', email: 'ella@example.com' },
  ];

  const rooms: Room[] = [
    { id: R.narra, name: 'Narra Hall · Room 304', ownerUserId: U.alex, createdAt: at(45 * DAY) },
    { id: R.acacia, name: 'Acacia Hall · Room 210', ownerUserId: U.ella, createdAt: at(30 * DAY) },
  ];

  const member = (
    id: ID,
    roomId: ID,
    userId: ID,
    displayName: string,
    role: RoomMember['role'],
    joinedDaysAgo: number,
  ): RoomMember => ({
    id,
    roomId,
    userId,
    displayName,
    role,
    status: 'active',
    joinedAt: at(joinedDaysAgo * DAY),
  });

  const members: RoomMember[] = [
    member(M.alex, R.narra, U.alex, 'Alex Santos', 'owner', 45),
    member(M.bea, R.narra, U.bea, 'Bea Reyes', 'member', 44),
    member(M.carlo, R.narra, U.carlo, 'Carlo Mendoza', 'member', 44),
    member(M.dana, R.narra, U.dana, 'Dana Cruz', 'member', 40),
    member(M.ella, R.acacia, U.ella, 'Ella Garcia', 'owner', 30),
  ];

  const invites: RoomInvite[] = [
    {
      roomId: R.narra,
      code: SEED_IDS.joinCodes.narra,
      expiresAt: new Date(now.getTime() + DAY).toISOString(),
      maxUses: 4,
      useCount: 3,
    },
    {
      roomId: R.acacia,
      code: SEED_IDS.joinCodes.acacia,
      expiresAt: new Date(now.getTime() + DAY).toISOString(),
      maxUses: 4,
      useCount: 0,
    },
  ];

  const everyone = [M.alex, M.bea, M.carlo, M.dana];
  let counter = 0;
  const expense = (
    category: ExpenseCategory,
    payer: ID,
    amountCentavos: number,
    paidAgoMs: number,
    participants: ID[],
    extra: Partial<Expense> = {},
  ): Expense => {
    counter += 1;
    return {
      id: `e-0000000${counter}-seed-4a1b-9c2d-${String(counter).padStart(12, '0')}`,
      roomId: R.narra,
      payerMemberId: payer,
      category,
      meralcoBilling: category === 'meralco' ? 'prepaid' : undefined,
      splitMode: 'equal',
      amountCentavos,
      currency: 'PHP',
      paidAt: at(paidAgoMs),
      status: 'active',
      shares: splitExpenseEqually(amountCentavos, participants, payer),
      createdByMemberId: payer,
      createdAt: at(paidAgoMs - 5 * 60 * 1000),
      ...extra,
    };
  };

  const expenses: Expense[] = [
    expense('meralco', M.alex, 40000, 20 * DAY + 3 * HOUR, everyone, {
      externalReference: 'MRL-20431',
    }),
    expense('internet', M.carlo, 149900, 15 * DAY, everyone, {
      note: 'Monthly fiber plan',
      status: 'voided',
      voidedAt: at(15 * DAY - HOUR),
      voidedByMemberId: M.carlo,
    }),
    expense('internet', M.carlo, 149900, 15 * DAY - 2 * HOUR, everyone, {
      note: 'Monthly fiber plan',
    }),
    expense('meralco', M.bea, 50000, 12 * DAY + 5 * HOUR, everyone),
    expense('water', M.dana, 18000, 8 * DAY, everyone),
    expense('groceries', M.alex, 100000, 5 * DAY + 2 * HOUR, [M.alex, M.bea, M.carlo], {
      note: 'Rice, eggs, dish soap (Dana was away)',
    }),
    expense('meralco', M.carlo, 30000, 3 * DAY + 6 * HOUR, everyone, {
      note: 'Load before the long weekend',
    }),
    // Dana's turn in the prepaid rotation: no split, so nobody owes anything for it.
    expense('meralco', M.dana, 20000, 27 * DAY, [M.dana], {
      splitMode: 'none',
      note: 'My turn this week',
    }),
  ];

  const settlements: Settlement[] = [
    {
      id: 's-00000001-seed-4c7d-8e2f-000000000001',
      roomId: R.narra,
      fromMemberId: M.bea,
      toMemberId: M.alex,
      amountCentavos: 5000,
      method: 'gcash',
      paidAt: at(2 * DAY),
      note: 'Part of my share',
      status: 'active',
      createdByMemberId: M.bea,
      createdAt: at(2 * DAY),
    },
  ];

  let activityCounter = 0;
  const event = (
    type: ActivityEvent['type'],
    actor: ID,
    entityId: ID,
    createdAt: string,
    metadata: ActivityEvent['metadata'] = {},
    roomId: ID = R.narra,
  ): ActivityEvent => {
    activityCounter += 1;
    return {
      id: `a-${String(activityCounter).padStart(8, '0')}-seed-4d2e-9f1a-000000000000`,
      roomId,
      actorMemberId: actor,
      type,
      entityId,
      metadata,
      createdAt,
    };
  };

  const activity: ActivityEvent[] = [
    event('room_created', M.alex, R.narra, rooms[0]!.createdAt),
    event('member_joined', M.bea, M.bea, at(44 * DAY)),
    event('member_joined', M.carlo, M.carlo, at(44 * DAY - HOUR)),
    event('member_joined', M.dana, M.dana, at(40 * DAY)),
    event('room_created', M.ella, R.acacia, rooms[1]!.createdAt, {}, R.acacia),
    ...expenses.map((e) =>
      event('expense_created', e.createdByMemberId, e.id, e.createdAt, {
        amountCentavos: e.amountCentavos,
        category: e.category,
      }),
    ),
    ...expenses
      .filter((e) => e.status === 'voided')
      .map((e) =>
        event('expense_voided', e.voidedByMemberId!, e.id, e.voidedAt!, {
          amountCentavos: e.amountCentavos,
          category: e.category,
        }),
      ),
    ...settlements.map((s) =>
      event('settlement_recorded', s.createdByMemberId, s.id, s.createdAt, {
        amountCentavos: s.amountCentavos,
        counterpartMemberId: s.toMemberId,
      }),
    ),
  ];

  return { users, rooms, members, invites, expenses, settlements, activity };
}
