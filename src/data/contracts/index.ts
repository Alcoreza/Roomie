import type {
  ActivityEvent,
  CreateExpenseInput,
  CreateSettlementInput,
  Expense,
  ID,
  PairwiseBalance,
  Room,
  RoomInvite,
  RoomMember,
  Settlement,
  User,
} from '@/domain/models';

/**
 * Repository contracts (FRONTEND_ARCHITECTURE.md §7). UI code depends on these interfaces only.
 * Mock implementations live in src/data/mock; the Supabase ones in src/data/supabase.
 * Every room-scoped call must be authorised again by the backend.
 */

export type RepositoryErrorCode =
  | 'network'
  | 'not_found'
  | 'forbidden'
  | 'invalid_credentials'
  | 'already_exists'
  | 'invalid_code'
  | 'expired_code'
  | 'email_not_confirmed'
  | 'rate_limited'
  | 'validation';

export class RepositoryError extends Error {
  constructor(
    public readonly code: RepositoryErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'RepositoryError';
  }
}

export function isRepositoryError(error: unknown): error is RepositoryError {
  return error instanceof RepositoryError;
}

export interface AuthRepository {
  signIn(input: { email: string; password: string }): Promise<User>;
  register(input: { displayName: string; email: string; password: string }): Promise<User>;
  signOut(): Promise<void>;
  /**
   * Permanently deletes the signed-in person's account, then signs out. Rooms and their records
   * stay for the other roommates: the person shows as "Former roommate" and a room they owned
   * passes to its longest-standing member.
   */
  deleteAccount(): Promise<void>;
  /** The person signed in on this device from a saved session, or null. Called at launch. */
  restoreSession(): Promise<User | null>;
  /** Calls `listener` when the saved session ends on its own (expired or revoked). */
  onSessionEnded(listener: () => void): () => void;
  /** Demo accounts offered on the sign-in screen. Empty when connected to a real backend. */
  listDemoAccounts(): Promise<Pick<User, 'id' | 'displayName' | 'email'>[]>;
}

export interface InvitePreview {
  roomId: ID;
  roomName: string;
  activeMemberCount: number;
  alreadyMember: boolean;
}

export interface RoomRepository {
  listForUser(userId: ID): Promise<Room[]>;
  getById(roomId: ID): Promise<Room>;
  create(input: { name: string; ownerUserId: ID }): Promise<Room>;
  /** Looks up a join code so the person can confirm the room before joining. */
  previewByCode(code: string): Promise<InvitePreview>;
  joinByCode(input: { userId: ID; code: string }): Promise<Room>;
  listMembers(roomId: ID): Promise<RoomMember[]>;
  getInvite(roomId: ID): Promise<RoomInvite>;
  regenerateInvite(input: { roomId: ID; actorMemberId: ID }): Promise<RoomInvite>;
}

export interface ExpenseRepository {
  list(roomId: ID): Promise<Expense[]>;
  getById(expenseId: ID): Promise<Expense>;
  getLatestMeralco(roomId: ID): Promise<Expense | null>;
  create(input: CreateExpenseInput): Promise<Expense>;
  void(expenseId: ID, actorMemberId: ID): Promise<void>;
}

export interface SettlementRepository {
  list(roomId: ID): Promise<Settlement[]>;
  create(input: CreateSettlementInput): Promise<Settlement>;
  void(settlementId: ID, actorMemberId: ID): Promise<void>;
}

export interface BalanceRepository {
  getRoomBalances(roomId: ID): Promise<PairwiseBalance[]>;
}

export interface ActivityRepository {
  list(roomId: ID, options?: { limit?: number }): Promise<ActivityEvent[]>;
}

/** What happened to a payment reminder (BACKEND.md, payment reminders). */
export type ReminderStatus = 'sent' | 'cooldown' | 'nothing_owed' | 'unreachable';

export interface ReminderResult {
  status: ReminderStatus;
  /** When this person can be reminded again (set for `sent` and `cooldown`). */
  nextAllowedAt: string | null;
}

export interface ReminderCooldown {
  toMemberId: ID;
  nextAllowedAt: string;
}

/**
 * Push reminders. The signed-in person is always taken from the session on the server, and
 * nobody can read another person's device token.
 */
export interface NotificationRepository {
  /** Saves this phone's Expo push token for the signed-in person. */
  registerDevice(input: { token: string; platform: 'ios' | 'android' }): Promise<void>;
  /** Removes this phone's token (on sign-out), so reminders stop reaching it. */
  unregisterDevice(token: string): Promise<void>;
  getSettings(): Promise<{ remindersMuted: boolean }>;
  setRemindersMuted(muted: boolean): Promise<void>;
  /** Roommates the signed-in person reminded recently, and when they can remind them again. */
  listReminderCooldowns(roomId: ID): Promise<ReminderCooldown[]>;
  /** Reminds a roommate who owes the signed-in person. About once a day per pair. */
  sendReminder(input: { roomId: ID; toMemberId: ID }): Promise<ReminderResult>;
}

export interface Repositories {
  auth: AuthRepository;
  rooms: RoomRepository;
  expenses: ExpenseRepository;
  settlements: SettlementRepository;
  balances: BalanceRepository;
  activity: ActivityRepository;
  notifications: NotificationRepository;
}

/** Development-only controls. `null` outside development or in API mode. */
export interface DataDevTools {
  setFailureMode(mode: 'none' | 'network' | 'not_found'): void;
  getFailureMode(): 'none' | 'network' | 'not_found';
  setLatencyEnabled(enabled: boolean): void;
  resetData(): void;
}
