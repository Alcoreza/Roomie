import { amountOwed, calculatePairwiseBalances } from '@/domain/calculateBalances';
import { DELETED_MEMBER_NAME } from '@/domain/labels';
import { MAX_AMOUNT_CENTAVOS } from '@/domain/money';
import type {
  ActivityEvent,
  Expense,
  ID,
  Room,
  RoomMember,
  Settlement,
  User,
} from '@/domain/models';
import { normalizeJoinCode } from '@/domain/schemas';
import { buildShares } from '@/domain/splitExpense';

import {
  RepositoryError,
  type DataDevTools,
  type InvitePreview,
  type Repositories,
} from '../contracts';
import { newId, newJoinCode } from './ids';
import { createSeedDatabase, type MockDatabase } from './seed';

/**
 * An in-memory backend that behaves like the real one should: it checks membership on every
 * room-scoped call, validates inputs again, generates IDs and timestamps, returns copies, and
 * adds latency so loading states are visible. Data resets when the app restarts.
 */

type FailureMode = 'none' | 'network' | 'not_found';

const INVITE_CODE_TTL_MS = 24 * 60 * 60 * 1000;
const INVITE_MAX_USES = 6;
/** Same rules as public.create_payment_reminder: about once a day per pair, 10 per hour. */
const REMINDER_COOLDOWN_MS = 20 * 60 * 60 * 1000;
const REMINDER_HOURLY_LIMIT = 10;

interface MockReminder {
  roomId: ID;
  fromMemberId: ID;
  toMemberId: ID;
  senderUserId: ID;
  at: number;
}

interface MockState {
  db: MockDatabase;
  currentUserId: ID | null;
  failureMode: FailureMode;
  latencyEnabled: boolean;
  idempotency: Map<string, ID>;
  reminders: MockReminder[];
  mutedUserIds: Set<ID>;
  /** Push token -> user. Demo roommates count as having a phone with notifications on. */
  devices: Map<string, ID>;
}

const clone = <T>(value: T): T =>
  value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);

export interface MockBackendOptions {
  /** Artificial latency range in ms. Defaults to 200–500. */
  latency?: { min: number; max: number };
  now?: () => Date;
}

export function createMockBackend(options: MockBackendOptions = {}): {
  repositories: Repositories;
  devTools: DataDevTools;
} {
  const latency = options.latency ?? { min: 200, max: 500 };
  const now = options.now ?? (() => new Date());

  const state: MockState = {
    db: createSeedDatabase(now()),
    currentUserId: null,
    failureMode: 'none',
    latencyEnabled: true,
    idempotency: new Map(),
    reminders: [],
    mutedUserIds: new Set(),
    devices: new Map(),
  };

  async function respond<T>(work: () => T): Promise<T> {
    if (state.latencyEnabled && latency.max > 0) {
      const ms = latency.min + Math.random() * (latency.max - latency.min);
      await new Promise((resolve) => setTimeout(resolve, ms));
    }
    if (state.failureMode === 'network') {
      throw new RepositoryError('network', "We couldn't reach the server. Check your connection.");
    }
    if (state.failureMode === 'not_found') {
      throw new RepositoryError('not_found', "We couldn't find that. It may have been removed.");
    }
    return clone(work());
  }

  // ---- authorisation helpers (the real backend must enforce the same rules) ----

  function requireUser(): User {
    const user = state.db.users.find((u) => u.id === state.currentUserId);
    if (!user) throw new RepositoryError('forbidden', 'Please sign in again.');
    return user;
  }

  function activeMembership(roomId: ID, userId: ID): RoomMember | undefined {
    return state.db.members.find(
      (m) => m.roomId === roomId && m.userId === userId && m.status === 'active',
    );
  }

  function requireMembership(roomId: ID): RoomMember {
    const user = requireUser();
    const membership = activeMembership(roomId, user.id);
    if (!membership) {
      // Same message as not-found so room IDs cannot be probed.
      throw new RepositoryError('not_found', "We couldn't find that room.");
    }
    return membership;
  }

  function requireActor(roomId: ID, actorMemberId: ID): RoomMember {
    const membership = requireMembership(roomId);
    if (membership.id !== actorMemberId) {
      throw new RepositoryError('forbidden', "You can't act on behalf of another member.");
    }
    return membership;
  }

  /** Product decision 2: only the room owner (creator/admin) can void a record. */
  function requireCanVoid(actor: RoomMember) {
    if (actor.role !== 'owner') {
      throw new RepositoryError('forbidden', 'Only the room owner can void records.');
    }
  }

  function requireActiveMember(roomId: ID, memberId: ID, label: string): RoomMember {
    const m = state.db.members.find(
      (x) => x.id === memberId && x.roomId === roomId && x.status === 'active',
    );
    if (!m) throw new RepositoryError('validation', `${label} is not an active member.`);
    return m;
  }

  function validateAmount(amount: number) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT_CENTAVOS) {
      throw new RepositoryError('validation', 'That amount is not allowed.');
    }
  }

  function validatePaidAt(iso: string) {
    const time = Date.parse(iso);
    if (Number.isNaN(time) || time > now().getTime() + 5 * 60_000) {
      throw new RepositoryError('validation', "The payment time can't be in the future.");
    }
  }

  function recordActivity(event: Omit<ActivityEvent, 'id' | 'createdAt'>) {
    state.db.activity.push({ ...event, id: newId(), createdAt: now().toISOString() });
  }

  function findInviteByCode(code: string) {
    const normalized = normalizeJoinCode(code);
    const invite = state.db.invites.find((i) => i.code === normalized);
    if (!invite) throw new RepositoryError('invalid_code', "That code doesn't match any room.");
    if (Date.parse(invite.expiresAt) < now().getTime()) {
      throw new RepositoryError('expired_code', 'That code has expired. Ask for a new one.');
    }
    if (invite.useCount >= invite.maxUses) {
      throw new RepositoryError('expired_code', 'That code has been used up. Ask for a new one.');
    }
    return invite;
  }

  const byNewest = <T extends { paidAt: string; createdAt: string }>(a: T, b: T) =>
    b.paidAt.localeCompare(a.paidAt) || b.createdAt.localeCompare(a.createdAt);

  const repositories: Repositories = {
    auth: {
      signIn: ({ email }) =>
        respond(() => {
          const user = state.db.users.find((u) => u.email === email.trim().toLowerCase());
          // Demo mode: passwords are not checked or stored. A real provider handles this.
          if (!user) {
            throw new RepositoryError('invalid_credentials', 'Email or password is incorrect.');
          }
          state.currentUserId = user.id;
          return user;
        }),
      register: ({ displayName, email }) =>
        respond(() => {
          const normalized = email.trim().toLowerCase();
          if (state.db.users.some((u) => u.email === normalized)) {
            throw new RepositoryError(
              'already_exists',
              'An account with that email already exists.',
            );
          }
          const user: User = { id: newId(), displayName: displayName.trim(), email: normalized };
          state.db.users.push(user);
          state.currentUserId = user.id;
          return user;
        }),
      signOut: () =>
        respond(() => {
          state.currentUserId = null;
        }),
      // Same rules as prepare_account_deletion() in the database.
      deleteAccount: () =>
        respond(() => {
          const user = requireUser();
          for (const m of state.db.members.filter((x) => x.userId === user.id)) {
            const wasActiveOwner = m.status === 'active' && m.role === 'owner';
            if (m.status === 'active') m.status = 'left';
            m.role = 'member';
            m.displayName = DELETED_MEMBER_NAME;
            if (wasActiveOwner) {
              const successor = state.db.members
                .filter((x) => x.roomId === m.roomId && x.status === 'active')
                .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))[0];
              const room = state.db.rooms.find((r) => r.id === m.roomId);
              if (successor) successor.role = 'owner';
              if (room) room.ownerUserId = successor?.userId ?? '';
            }
          }
          state.db.users = state.db.users.filter((u) => u.id !== user.id);
          state.mutedUserIds.delete(user.id);
          for (const [token, owner] of state.devices) {
            if (owner === user.id) state.devices.delete(token);
          }
          state.currentUserId = null;
        }),
      // Demo sessions are never saved, so there is nothing to restore after a restart.
      restoreSession: () => Promise.resolve(null),
      onSessionEnded: () => () => {},
      listDemoAccounts: () =>
        respond(() =>
          state.db.users
            .filter((u) => u.email.endsWith('@example.com'))
            .map(({ id, displayName, email }) => ({ id, displayName, email })),
        ),
    },

    rooms: {
      listForUser: (userId) =>
        respond(() => {
          const user = requireUser();
          if (user.id !== userId) throw new RepositoryError('forbidden', 'Not allowed.');
          const roomIds = new Set(
            state.db.members
              .filter((m) => m.userId === userId && m.status === 'active')
              .map((m) => m.roomId),
          );
          return state.db.rooms.filter((r) => roomIds.has(r.id));
        }),
      getById: (roomId) =>
        respond(() => {
          requireMembership(roomId);
          const room = state.db.rooms.find((r) => r.id === roomId);
          if (!room) throw new RepositoryError('not_found', "We couldn't find that room.");
          return room;
        }),
      create: ({ name, ownerUserId }) =>
        respond(() => {
          const user = requireUser();
          if (user.id !== ownerUserId) throw new RepositoryError('forbidden', 'Not allowed.');
          const trimmed = name.trim();
          if (trimmed.length < 2 || trimmed.length > 60) {
            throw new RepositoryError('validation', 'Room name must be 2–60 characters.');
          }
          const room: Room = {
            id: newId(),
            name: trimmed,
            ownerUserId,
            createdAt: now().toISOString(),
          };
          const owner: RoomMember = {
            id: newId(),
            roomId: room.id,
            userId: user.id,
            displayName: user.displayName,
            role: 'owner',
            status: 'active',
            joinedAt: room.createdAt,
          };
          state.db.rooms.push(room);
          state.db.members.push(owner);
          state.db.invites.push({
            roomId: room.id,
            code: newJoinCode(),
            expiresAt: new Date(now().getTime() + INVITE_CODE_TTL_MS).toISOString(),
            maxUses: INVITE_MAX_USES,
            useCount: 0,
          });
          recordActivity({
            roomId: room.id,
            actorMemberId: owner.id,
            type: 'room_created',
            entityId: room.id,
            metadata: {},
          });
          return room;
        }),
      previewByCode: (code) =>
        respond((): InvitePreview => {
          const user = requireUser();
          const invite = findInviteByCode(code);
          const room = state.db.rooms.find((r) => r.id === invite.roomId)!;
          return {
            roomId: room.id,
            roomName: room.name,
            activeMemberCount: state.db.members.filter(
              (m) => m.roomId === room.id && m.status === 'active',
            ).length,
            alreadyMember: !!activeMembership(room.id, user.id),
          };
        }),
      joinByCode: ({ userId, code }) =>
        respond(() => {
          const user = requireUser();
          if (user.id !== userId) throw new RepositoryError('forbidden', 'Not allowed.');
          const invite = findInviteByCode(code);
          const room = state.db.rooms.find((r) => r.id === invite.roomId)!;
          // Joining twice must not create a second active membership.
          if (activeMembership(room.id, user.id)) return room;
          invite.useCount += 1;
          const membership: RoomMember = {
            id: newId(),
            roomId: room.id,
            userId: user.id,
            displayName: user.displayName,
            role: 'member',
            status: 'active',
            joinedAt: now().toISOString(),
          };
          state.db.members.push(membership);
          recordActivity({
            roomId: room.id,
            actorMemberId: membership.id,
            type: 'member_joined',
            entityId: membership.id,
            metadata: {},
          });
          return room;
        }),
      listMembers: (roomId) =>
        respond(() => {
          requireMembership(roomId);
          return state.db.members.filter((m) => m.roomId === roomId);
        }),
      getInvite: (roomId) =>
        respond(() => {
          requireMembership(roomId);
          const invite = state.db.invites.find((i) => i.roomId === roomId);
          if (!invite) throw new RepositoryError('not_found', 'This room has no invite yet.');
          return invite;
        }),
      regenerateInvite: ({ roomId, actorMemberId }) =>
        respond(() => {
          const actor = requireActor(roomId, actorMemberId);
          if (actor.role !== 'owner') {
            throw new RepositoryError('forbidden', 'Only the room owner can make a new code.');
          }
          const invite = state.db.invites.find((i) => i.roomId === roomId);
          const next = {
            roomId,
            code: newJoinCode(),
            expiresAt: new Date(now().getTime() + INVITE_CODE_TTL_MS).toISOString(),
            maxUses: INVITE_MAX_USES,
            useCount: 0,
          };
          if (invite) Object.assign(invite, next);
          else state.db.invites.push(next);
          recordActivity({
            roomId,
            actorMemberId,
            type: 'invite_regenerated',
            entityId: roomId,
            metadata: {},
          });
          return next;
        }),
    },

    expenses: {
      list: (roomId) =>
        respond(() => {
          requireMembership(roomId);
          return state.db.expenses.filter((e) => e.roomId === roomId).sort(byNewest);
        }),
      getById: (expenseId) =>
        respond(() => {
          const expense = state.db.expenses.find((e) => e.id === expenseId);
          if (!expense) throw new RepositoryError('not_found', "We couldn't find that expense.");
          requireMembership(expense.roomId);
          return expense;
        }),
      getLatestMeralco: (roomId) =>
        respond(() => {
          requireMembership(roomId);
          return (
            state.db.expenses
              .filter(
                (e) => e.roomId === roomId && e.category === 'meralco' && e.status === 'active',
              )
              .sort(byNewest)[0] ?? null
          );
        }),
      create: (input) =>
        respond(() => {
          requireActor(input.roomId, input.createdByMemberId);
          const existingId = state.idempotency.get(input.idempotencyKey);
          if (existingId) return state.db.expenses.find((e) => e.id === existingId)!;

          validateAmount(input.amountCentavos);
          validatePaidAt(input.paidAt);
          requireActiveMember(input.roomId, input.payerMemberId, 'The payer');
          // Same cleanup and limits as create_expense in the database.
          const description =
            input.category === 'other'
              ? input.description
                  ?.replace(/\p{Cc}/gu, ' ')
                  .replace(/\s+/g, ' ')
                  .trim() || undefined
              : undefined;
          if (input.category === 'other') {
            if (!description) {
              throw new RepositoryError('validation', 'Describe what this expense was for.');
            }
            if (description.length < 2) {
              throw new RepositoryError(
                'validation',
                'Use at least 2 characters for the description.',
              );
            }
            if (description.length > 60) {
              throw new RepositoryError(
                'validation',
                'Description must be 60 characters or fewer.',
              );
            }
          }
          if (input.category === 'meralco' && !input.meralcoBilling) {
            throw new RepositoryError('validation', 'Choose prepaid or postpaid.');
          }
          if (input.meralcoBilling === 'postpaid' && input.splitMode === 'none') {
            throw new RepositoryError('validation', 'Postpaid bills are split between roommates.');
          }
          const participants =
            input.splitMode === 'none' ? [input.payerMemberId] : input.participantMemberIds;
          for (const id of participants) {
            requireActiveMember(input.roomId, id, 'Everyone in the split');
          }
          let shares;
          try {
            shares = buildShares(
              input.amountCentavos,
              input.splitMode,
              participants,
              input.payerMemberId,
            );
          } catch (error) {
            throw new RepositoryError('validation', (error as Error).message);
          }
          const timestamp = now().toISOString();
          const expense: Expense = {
            id: newId(),
            roomId: input.roomId,
            payerMemberId: input.payerMemberId,
            category: input.category,
            meralcoBilling: input.category === 'meralco' ? input.meralcoBilling : undefined,
            splitMode: input.splitMode,
            amountCentavos: input.amountCentavos,
            currency: 'PHP',
            paidAt: input.paidAt,
            description,
            note: input.note?.trim().slice(0, 200) || undefined,
            externalReference: input.externalReference?.trim().slice(0, 64) || undefined,
            status: 'active',
            shares,
            createdByMemberId: input.createdByMemberId,
            createdAt: timestamp,
          };
          // Ledger and activity are written together, like one database transaction.
          state.db.expenses.push(expense);
          state.idempotency.set(input.idempotencyKey, expense.id);
          recordActivity({
            roomId: input.roomId,
            actorMemberId: input.createdByMemberId,
            type: 'expense_created',
            entityId: expense.id,
            metadata: { amountCentavos: expense.amountCentavos, category: expense.category },
          });
          return expense;
        }),
      void: (expenseId, actorMemberId) =>
        respond(() => {
          const expense = state.db.expenses.find((e) => e.id === expenseId);
          if (!expense) throw new RepositoryError('not_found', "We couldn't find that expense.");
          const actor = requireActor(expense.roomId, actorMemberId);
          requireCanVoid(actor);
          if (expense.status === 'voided') return;
          expense.status = 'voided';
          expense.voidedAt = now().toISOString();
          expense.voidedByMemberId = actorMemberId;
          recordActivity({
            roomId: expense.roomId,
            actorMemberId,
            type: 'expense_voided',
            entityId: expense.id,
            metadata: { amountCentavos: expense.amountCentavos, category: expense.category },
          });
        }),
    },

    settlements: {
      list: (roomId) =>
        respond(() => {
          requireMembership(roomId);
          return state.db.settlements.filter((s) => s.roomId === roomId).sort(byNewest);
        }),
      create: (input) =>
        respond(() => {
          const actor = requireActor(input.roomId, input.createdByMemberId);
          const existingId = state.idempotency.get(input.idempotencyKey);
          if (existingId) return state.db.settlements.find((s) => s.id === existingId)!;
          // Same rule as create_settlement: only the payer or the receiver records a payment.
          if (actor.id !== input.fromMemberId && actor.id !== input.toMemberId) {
            throw new RepositoryError(
              'forbidden',
              'Only the person who paid or who got paid can record this payment.',
            );
          }

          validateAmount(input.amountCentavos);
          validatePaidAt(input.paidAt);
          if (input.fromMemberId === input.toMemberId) {
            throw new RepositoryError('validation', 'The sender and receiver must be different.');
          }
          requireActiveMember(input.roomId, input.fromMemberId, 'The sender');
          requireActiveMember(input.roomId, input.toMemberId, 'The receiver');
          // Product decision 1: a payment can't be more than what is currently owed.
          const owed = amountOwed(
            calculatePairwiseBalances(
              state.db.expenses.filter((e) => e.roomId === input.roomId),
              state.db.settlements.filter((s) => s.roomId === input.roomId),
            ),
            input.fromMemberId,
            input.toMemberId,
          );
          if (input.amountCentavos > owed) {
            throw new RepositoryError(
              'validation',
              owed === 0
                ? 'Nothing is owed between these two right now.'
                : "A payment can't be more than what is currently owed.",
            );
          }
          const settlement: Settlement = {
            id: newId(),
            roomId: input.roomId,
            fromMemberId: input.fromMemberId,
            toMemberId: input.toMemberId,
            amountCentavos: input.amountCentavos,
            method: input.method,
            paidAt: input.paidAt,
            note: input.note?.trim().slice(0, 200) || undefined,
            status: 'active',
            createdByMemberId: input.createdByMemberId,
            createdAt: now().toISOString(),
          };
          state.db.settlements.push(settlement);
          state.idempotency.set(input.idempotencyKey, settlement.id);
          recordActivity({
            roomId: input.roomId,
            actorMemberId: input.createdByMemberId,
            type: 'settlement_recorded',
            entityId: settlement.id,
            metadata: {
              amountCentavos: settlement.amountCentavos,
              counterpartMemberId: settlement.toMemberId,
            },
          });
          return settlement;
        }),
      void: (settlementId, actorMemberId) =>
        respond(() => {
          const settlement = state.db.settlements.find((s) => s.id === settlementId);
          if (!settlement) throw new RepositoryError('not_found', "We couldn't find that payment.");
          const actor = requireActor(settlement.roomId, actorMemberId);
          requireCanVoid(actor);
          if (settlement.status === 'voided') return;
          settlement.status = 'voided';
          settlement.voidedAt = now().toISOString();
          settlement.voidedByMemberId = actorMemberId;
          recordActivity({
            roomId: settlement.roomId,
            actorMemberId,
            type: 'settlement_voided',
            entityId: settlement.id,
            metadata: {
              amountCentavos: settlement.amountCentavos,
              counterpartMemberId: settlement.toMemberId,
            },
          });
        }),
    },

    balances: {
      getRoomBalances: (roomId) =>
        respond(() => {
          requireMembership(roomId);
          return calculatePairwiseBalances(
            state.db.expenses.filter((e) => e.roomId === roomId),
            state.db.settlements.filter((s) => s.roomId === roomId),
          );
        }),
    },

    notifications: {
      registerDevice: ({ token }) =>
        respond(() => {
          state.devices.set(token, requireUser().id);
        }),
      unregisterDevice: (token) =>
        respond(() => {
          if (state.devices.get(token) === requireUser().id) state.devices.delete(token);
        }),
      getSettings: () =>
        respond(() => ({ remindersMuted: state.mutedUserIds.has(requireUser().id) })),
      setRemindersMuted: (muted) =>
        respond(() => {
          const user = requireUser();
          if (muted) state.mutedUserIds.add(user.id);
          else state.mutedUserIds.delete(user.id);
        }),
      listReminderCooldowns: (roomId) =>
        respond(() => {
          const me = requireMembership(roomId);
          const since = now().getTime() - REMINDER_COOLDOWN_MS;
          const latest = new Map<ID, number>();
          for (const r of state.reminders) {
            if (r.roomId !== roomId || r.fromMemberId !== me.id || r.at <= since) continue;
            latest.set(r.toMemberId, Math.max(latest.get(r.toMemberId) ?? 0, r.at));
          }
          return [...latest].map(([toMemberId, at]) => ({
            toMemberId,
            nextAllowedAt: new Date(at + REMINDER_COOLDOWN_MS).toISOString(),
          }));
        }),
      sendReminder: ({ roomId, toMemberId }) =>
        respond(() => {
          const me = requireMembership(roomId);
          if (toMemberId === me.id) {
            throw new RepositoryError('validation', "You can't remind yourself.");
          }
          const to = requireActiveMember(roomId, toMemberId, 'That roommate');
          const t = now().getTime();
          const lastHour = state.reminders.filter(
            (r) => r.senderUserId === me.userId && r.at > t - 60 * 60 * 1000,
          );
          if (lastHour.length >= REMINDER_HOURLY_LIMIT) {
            throw new RepositoryError(
              'rate_limited',
              'You sent a lot of reminders. Try again in an hour.',
            );
          }
          const owed = amountOwed(
            calculatePairwiseBalances(
              state.db.expenses.filter((e) => e.roomId === roomId),
              state.db.settlements.filter((s) => s.roomId === roomId),
            ),
            toMemberId,
            me.id,
          );
          if (owed <= 0) return { status: 'nothing_owed' as const, nextAllowedAt: null };
          const last = Math.max(
            0,
            ...state.reminders
              .filter(
                (r) =>
                  r.roomId === roomId && r.fromMemberId === me.id && r.toMemberId === toMemberId,
              )
              .map((r) => r.at),
          );
          if (last > t - REMINDER_COOLDOWN_MS) {
            return {
              status: 'cooldown' as const,
              nextAllowedAt: new Date(last + REMINDER_COOLDOWN_MS).toISOString(),
            };
          }
          if (state.mutedUserIds.has(to.userId)) {
            return { status: 'unreachable' as const, nextAllowedAt: null };
          }
          state.reminders.push({
            roomId,
            fromMemberId: me.id,
            toMemberId,
            senderUserId: me.userId,
            at: t,
          });
          return {
            status: 'sent' as const,
            nextAllowedAt: new Date(t + REMINDER_COOLDOWN_MS).toISOString(),
          };
        }),
    },

    activity: {
      list: (roomId, opts) =>
        respond(() => {
          requireMembership(roomId);
          const events = state.db.activity
            .filter((a) => a.roomId === roomId)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          return opts?.limit ? events.slice(0, opts.limit) : events;
        }),
    },
  };

  const devTools: DataDevTools = {
    setFailureMode: (mode) => {
      state.failureMode = mode;
    },
    getFailureMode: () => state.failureMode,
    setLatencyEnabled: (enabled) => {
      state.latencyEnabled = enabled;
    },
    resetData: () => {
      state.db = createSeedDatabase(now());
      state.idempotency.clear();
      state.reminders = [];
      state.mutedUserIds.clear();
      state.devices.clear();
      state.failureMode = 'none';
      // The signed-in user stays signed in if they exist in the fresh seed.
      if (!state.db.users.some((u) => u.id === state.currentUserId)) state.currentUserId = null;
    },
  };

  return { repositories, devTools };
}
