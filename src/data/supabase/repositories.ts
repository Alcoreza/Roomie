import {
  FunctionsHttpError,
  type SupabaseClient,
  type User as AuthUser,
} from '@supabase/supabase-js';

import type { ID, User } from '@/domain/models';
import { normalizeJoinCode } from '@/domain/schemas';

import {
  RepositoryError,
  type InvitePreview,
  type ReminderResult,
  type ReminderStatus,
  type Repositories,
  type RepositoryErrorCode,
} from '../contracts';
import { toRepositoryError, unwrap } from './errors';
import {
  ACTIVITY_COLUMNS,
  EXPENSE_COLUMNS,
  MEMBER_COLUMNS,
  ROOM_COLUMNS,
  SETTLEMENT_COLUMNS,
  toActivity,
  toBalances,
  toExpense,
  toInvite,
  toMember,
  toRoom,
  toSettlement,
  type ActivityRow,
  type BalanceRow,
  type ExpenseRow,
  type InviteRow,
  type MemberRow,
  type RoomRow,
  type SettlementRow,
} from './mappers';

/**
 * Repository contracts on Supabase. Reads are plain selects (row-level security limits them
 * to the caller's rooms); every write is an RPC function that checks the caller and the
 * product rules again on the server. Anything sent from here is treated as untrusted there.
 */

type JoinStatus = 'ok' | 'invalid_code' | 'expired_code' | 'used_up' | 'rate_limited';

function joinStatusError(status: Exclude<JoinStatus, 'ok'>): RepositoryError {
  switch (status) {
    case 'invalid_code':
      return new RepositoryError('invalid_code', "That code doesn't match any room.");
    case 'expired_code':
      return new RepositoryError('expired_code', 'That code has expired. Ask for a new one.');
    case 'used_up':
      return new RepositoryError('expired_code', 'That code has been used up. Ask for a new one.');
    case 'rate_limited':
      return new RepositoryError(
        'rate_limited',
        'Too many wrong codes. Wait 15 minutes, then try again.',
      );
  }
}

/**
 * Builds the minimal user needed while offline. Auth metadata is user-controlled, so it is
 * cleaned and used for display only; all authorization continues to happen on the server.
 */
function userFromSavedSession(authUser: AuthUser): User {
  const clean = (value: unknown): string =>
    typeof value === 'string'
      ? value
          .replace(/[\u0000-\u001f\u007f]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 40)
      : '';
  const metadataName = clean(authUser.user_metadata?.display_name);
  const email = authUser.email ?? '';
  const emailName = clean(email.split('@')[0]);
  const displayName =
    metadataName.length >= 2 ? metadataName : emailName.length >= 2 ? emailName : 'Roommate';
  return { id: authUser.id, displayName, email };
}

const FUNCTION_ERROR_CODES: readonly RepositoryErrorCode[] = [
  'network',
  'not_found',
  'forbidden',
  'validation',
  'rate_limited',
];

/** Edge Function errors carry `{ code, message }` written for people; anything else is generic. */
async function functionError(error: unknown): Promise<RepositoryError> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await (error.context as Response).json()) as {
        code?: unknown;
        message?: unknown;
      };
      if (
        typeof body.code === 'string' &&
        typeof body.message === 'string' &&
        (FUNCTION_ERROR_CODES as readonly string[]).includes(body.code)
      ) {
        return new RepositoryError(body.code as RepositoryErrorCode, body.message.slice(0, 200));
      }
    } catch {
      // Not JSON: fall through.
    }
    return new RepositoryError('validation', 'Something went wrong. Please try again.');
  }
  // FunctionsFetchError / FunctionsRelayError: the function could not be reached.
  return new RepositoryError('network', "We couldn't reach the server. Check your connection.");
}

const REMINDER_STATUSES: readonly ReminderStatus[] = [
  'sent',
  'cooldown',
  'nothing_owed',
  'unreachable',
];

/** Wraps a call so every failure, including thrown fetch errors, is a RepositoryError. */
async function run<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw toRepositoryError(error);
  }
}

export function createSupabaseRepositories(client: SupabaseClient): Repositories {
  async function loadUser(authUser: AuthUser): Promise<User> {
    const profile = unwrap(
      await client.from('profiles').select('display_name').eq('id', authUser.id).maybeSingle(),
    ) as { display_name: string } | null;
    if (!profile) throw new RepositoryError('forbidden', 'Please sign in again.');
    return { id: authUser.id, displayName: profile.display_name, email: authUser.email ?? '' };
  }

  async function requireUserId(): Promise<ID> {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new RepositoryError('forbidden', 'Please sign in again.');
    return id;
  }

  async function getExpense(expenseId: ID) {
    const row = unwrap(
      await client.from('expenses').select(EXPENSE_COLUMNS).eq('id', expenseId).maybeSingle(),
    ) as ExpenseRow | null;
    if (!row) throw new RepositoryError('not_found', "We couldn't find that expense.");
    return toExpense(row);
  }

  async function getRoom(roomId: ID) {
    const row = unwrap(
      await client.from('rooms').select(ROOM_COLUMNS).eq('id', roomId).maybeSingle(),
    ) as RoomRow | null;
    // Rooms you are not in look the same as rooms that don't exist.
    if (!row) throw new RepositoryError('not_found', "We couldn't find that room.");
    return toRoom(row);
  }

  return {
    auth: {
      signIn: ({ email, password }) =>
        run(async () => {
          const { data, error } = await client.auth.signInWithPassword({
            email: email.trim().toLowerCase(),
            password,
          });
          if (error || !data.user) throw toRepositoryError(error);
          return loadUser(data.user);
        }),
      register: ({ displayName, email, password }) =>
        run(async () => {
          const data = unwrap(
            await client.auth.signUp({
              email: email.trim().toLowerCase(),
              password,
              options: { data: { display_name: displayName.trim() } },
            }),
          );
          // With email confirmation on (required for the public app) there is no session yet.
          // The same answer is given whether or not the email was already registered.
          if (!data.session || !data.user) {
            throw new RepositoryError(
              'email_not_confirmed',
              `We sent a confirmation link to ${email.trim().toLowerCase()}. Open it, then sign in.`,
            );
          }
          return loadUser(data.user);
        }),
      signOut: () =>
        run(async () => {
          // Local scope clears this device first and only then attempts best-effort server
          // revocation. It also avoids unexpectedly signing the person out on every device.
          const { error } = await client.auth.signOut({ scope: 'local' });
          if (error && toRepositoryError(error).code !== 'network') throw error;
        }),
      // The delete-account Edge Function hands rooms over in the database, then deletes the
      // sign-in account with the secret key (which never reaches this app).
      deleteAccount: () =>
        run(async () => {
          const { error } = await client.functions.invoke('delete-account', { body: {} });
          if (error) throw await functionError(error);
          // The account is gone on the server; clear this device's saved session.
          await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
        }),
      restoreSession: () =>
        run(async () => {
          const { data } = await client.auth.getSession();
          if (!data.session) return null;
          // Check the saved session with the server so a revoked one is not trusted.
          const { data: fresh, error } = await client.auth.getUser();
          if (error) {
            if (toRepositoryError(error).code === 'network') {
              // Offline: use only saved, display-only session fields. The server will still
              // validate the token and enforce RLS whenever a request can reach it.
              return userFromSavedSession(data.session.user);
            }
            await client.auth.signOut({ scope: 'local' });
            return null;
          }
          return loadUser(fresh.user);
        }),
      onSessionEnded: (listener) => {
        const { data } = client.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_OUT') listener();
        });
        return () => data.subscription.unsubscribe();
      },
      listDemoAccounts: () => Promise.resolve([]),
    },

    rooms: {
      listForUser: (userId) =>
        run(async () => {
          if ((await requireUserId()) !== userId) {
            throw new RepositoryError('forbidden', 'Not allowed.');
          }
          const rows = unwrap(
            await client.from('rooms').select(ROOM_COLUMNS).order('created_at'),
          ) as RoomRow[];
          return rows.map(toRoom);
        }),
      getById: (roomId) => run(() => getRoom(roomId)),
      create: ({ name }) =>
        run(async () => {
          const row = unwrap(await client.rpc('create_room', { p_name: name })) as RoomRow;
          return toRoom(row);
        }),
      previewByCode: (code) =>
        run(async () => {
          const rows = unwrap(
            await client.rpc('preview_invite', { p_code: normalizeJoinCode(code) }),
          ) as {
            status: JoinStatus;
            room_id: string;
            room_name: string;
            active_member_count: number;
            already_member: boolean;
          }[];
          const row = rows[0];
          if (!row) throw joinStatusError('invalid_code');
          if (row.status !== 'ok') throw joinStatusError(row.status);
          const preview: InvitePreview = {
            roomId: row.room_id,
            roomName: row.room_name,
            activeMemberCount: row.active_member_count,
            alreadyMember: row.already_member,
          };
          return preview;
        }),
      joinByCode: ({ userId, code }) =>
        run(async () => {
          if ((await requireUserId()) !== userId) {
            throw new RepositoryError('forbidden', 'Not allowed.');
          }
          const rows = unwrap(
            await client.rpc('join_room', { p_code: normalizeJoinCode(code) }),
          ) as ({ status: JoinStatus } & {
            room_id: string;
            room_name: string;
            owner_user_id: string | null;
            created_at: string;
          })[];
          const row = rows[0];
          if (!row) throw joinStatusError('invalid_code');
          if (row.status !== 'ok') throw joinStatusError(row.status);
          return toRoom({
            id: row.room_id,
            name: row.room_name,
            owner_user_id: row.owner_user_id,
            created_at: row.created_at,
          });
        }),
      listMembers: (roomId) =>
        run(async () => {
          await getRoom(roomId);
          const rows = unwrap(
            await client
              .from('room_members')
              .select(MEMBER_COLUMNS)
              .eq('room_id', roomId)
              .order('joined_at'),
          ) as MemberRow[];
          return rows.map(toMember);
        }),
      getInvite: (roomId) =>
        run(async () => {
          const rows = unwrap(
            await client.rpc('get_room_invite', { p_room_id: roomId }),
          ) as InviteRow[];
          if (!rows[0]) throw new RepositoryError('not_found', 'This room has no invite yet.');
          return toInvite(rows[0]);
        }),
      // The acting member is taken from the session on the server, never from the request.
      regenerateInvite: ({ roomId }) =>
        run(async () => {
          const rows = unwrap(
            await client.rpc('regenerate_room_invite', { p_room_id: roomId }),
          ) as InviteRow[];
          if (!rows[0]) throw new RepositoryError('not_found', "We couldn't find that room.");
          return toInvite(rows[0]);
        }),
    },

    expenses: {
      list: (roomId) =>
        run(async () => {
          await getRoom(roomId);
          const rows = unwrap(
            await client
              .from('expenses')
              .select(EXPENSE_COLUMNS)
              .eq('room_id', roomId)
              .order('paid_at', { ascending: false })
              .order('created_at', { ascending: false }),
          ) as unknown as ExpenseRow[];
          return rows.map(toExpense);
        }),
      getById: (expenseId) => run(() => getExpense(expenseId)),
      getLatestMeralco: (roomId) =>
        run(async () => {
          await getRoom(roomId);
          const row = unwrap(
            await client
              .from('expenses')
              .select(EXPENSE_COLUMNS)
              .eq('room_id', roomId)
              .eq('category', 'meralco')
              .eq('status', 'active')
              .order('paid_at', { ascending: false })
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle(),
          ) as unknown as ExpenseRow | null;
          return row ? toExpense(row) : null;
        }),
      create: (input) =>
        run(async () => {
          const row = unwrap(
            await client.rpc('create_expense', {
              p_room_id: input.roomId,
              p_payer_member_id: input.payerMemberId,
              p_category: input.category,
              p_meralco_billing: input.meralcoBilling ?? null,
              p_split_mode: input.splitMode,
              p_amount_centavos: input.amountCentavos,
              p_paid_at: input.paidAt,
              p_participant_member_ids: input.participantMemberIds,
              p_note: input.note ?? null,
              p_external_reference: input.externalReference ?? null,
              p_idempotency_key: input.idempotencyKey,
              // Sent only for "other", so the other categories keep working against a
              // database that does not have the description migration yet.
              ...(input.category === 'other' ? { p_description: input.description ?? null } : {}),
            }),
          ) as ExpenseRow;
          // Read it back with its shares.
          return getExpense(row.id);
        }),
      void: (expenseId) =>
        run(async () => {
          unwrap(await client.rpc('void_expense', { p_expense_id: expenseId }));
        }),
    },

    settlements: {
      list: (roomId) =>
        run(async () => {
          await getRoom(roomId);
          const rows = unwrap(
            await client
              .from('settlements')
              .select(SETTLEMENT_COLUMNS)
              .eq('room_id', roomId)
              .order('paid_at', { ascending: false })
              .order('created_at', { ascending: false }),
          ) as SettlementRow[];
          return rows.map(toSettlement);
        }),
      create: (input) =>
        run(async () => {
          const row = unwrap(
            await client.rpc('create_settlement', {
              p_room_id: input.roomId,
              p_from_member_id: input.fromMemberId,
              p_to_member_id: input.toMemberId,
              p_amount_centavos: input.amountCentavos,
              p_method: input.method,
              p_paid_at: input.paidAt,
              p_note: input.note ?? null,
              p_idempotency_key: input.idempotencyKey,
            }),
          ) as SettlementRow;
          return toSettlement(row);
        }),
      void: (settlementId) =>
        run(async () => {
          unwrap(await client.rpc('void_settlement', { p_settlement_id: settlementId }));
        }),
    },

    balances: {
      getRoomBalances: (roomId) =>
        run(async () => {
          const rows = unwrap(
            await client.rpc('get_room_balances', { p_room_id: roomId }),
          ) as BalanceRow[];
          return toBalances(rows);
        }),
    },

    notifications: {
      registerDevice: ({ token, platform }) =>
        run(async () => {
          unwrap(await client.rpc('register_push_token', { p_token: token, p_platform: platform }));
        }),
      unregisterDevice: (token) =>
        run(async () => {
          unwrap(await client.rpc('unregister_push_token', { p_token: token }));
        }),
      getSettings: () =>
        run(async () => {
          const rows = unwrap(await client.rpc('get_notification_settings')) as {
            reminders_muted: boolean;
          }[];
          return { remindersMuted: rows[0]?.reminders_muted ?? false };
        }),
      setRemindersMuted: (muted) =>
        run(async () => {
          unwrap(await client.rpc('set_reminders_muted', { p_muted: muted }));
        }),
      listReminderCooldowns: (roomId) =>
        run(async () => {
          const rows = unwrap(
            await client.rpc('get_reminder_cooldowns', { p_room_id: roomId }),
          ) as { to_member_id: string; next_allowed_at: string }[];
          return rows.map((r) => ({
            toMemberId: r.to_member_id,
            nextAllowedAt: r.next_allowed_at,
          }));
        }),
      // Sent by the send-reminder Edge Function, which checks every rule in the database first.
      sendReminder: ({ roomId, toMemberId }) =>
        run(async () => {
          const { data, error } = await client.functions.invoke('send-reminder', {
            body: { roomId, toMemberId },
          });
          if (error) throw await functionError(error);
          const body = (data ?? {}) as { status?: unknown; nextAllowedAt?: unknown };
          if (!(REMINDER_STATUSES as readonly unknown[]).includes(body.status)) {
            throw new RepositoryError('validation', 'Something went wrong. Please try again.');
          }
          const result: ReminderResult = {
            status: body.status as ReminderStatus,
            nextAllowedAt: typeof body.nextAllowedAt === 'string' ? body.nextAllowedAt : null,
          };
          return result;
        }),
    },

    activity: {
      list: (roomId, options) =>
        run(async () => {
          await getRoom(roomId);
          let query = client
            .from('activity_events')
            .select(ACTIVITY_COLUMNS)
            .eq('room_id', roomId)
            .order('created_at', { ascending: false });
          // Without a limit the newest 200 events are enough for the feed.
          query = query.limit(Math.min(Math.max(options?.limit ?? 200, 1), 200));
          const rows = unwrap(await query) as ActivityRow[];
          return rows.map(toActivity);
        }),
    },
  };
}
