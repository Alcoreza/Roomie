# MyRoomie backend guide (for Codex and other coding agents)

Read this before you change anything under `supabase/` or `src/data/`. It describes how the
backend is built, how data flows through the app, the rules that must never break, and the
workflow for making changes safely.

MyRoomie ("Dorm Expenses Together") is an Expo SDK 58 / React Native app for 3–4 person dorm
rooms. It tracks shared expenses (mainly Meralco electricity), who owes whom, and payments
between roommates. **The app will be published to the public**, so the database is the
security boundary. Treat every request from the app as untrusted.

Related docs:

- `AGENTS.md`: Expo rules and commands (read it too; Expo APIs change every SDK).
- `docs/obsidian/Architecture/Backend (Supabase).md`: the same design, shorter.
- `docs/obsidian/Decisions/Decision log.md` and `Open questions.md`: product decisions.
  **Never invent a product rule.** If something is undecided, keep the current behaviour and
  ask the person.
- Supabase skills for agents: `.claude/skills/supabase` and
  `.claude/skills/supabase-postgres-best-practices`. Read their `SKILL.md` before schema work.
- Design skills for UI work: `.claude/skills/impeccable` (start with `reference/android.md` and
  `craft-floor.md`) and `.claude/skills/ui-ux-pro-max` (`references/quick-reference.md`).

---

## 1. Stack

| Layer   | Tech                                                                                                             |
| ------- | ---------------------------------------------------------------------------------------------------------------- |
| App     | Expo SDK 58, React Native 0.88, TypeScript strict, Expo Router, TanStack Query, React Hook Form + Zod            |
| Backend | Supabase (hosted Postgres 17, Supabase Auth email + password, PostgREST Data API)                                |
| Client  | `@supabase/supabase-js` v2, session stored with `expo-sqlite` localStorage (native) / browser localStorage (web) |
| Tooling | Supabase CLI 3.4.0 (pinned dev dependency), PGlite 0.6.1 for database tests without Docker                       |

Hosted project: linked in `supabase/.temp` (git-ignored). Region: Sydney (ap-southeast-2).
The person's Supabase account also has unrelated projects (SmartFeather, Pedalya). **Never
link or change any project other than the one already linked.**

---

## 2. Architecture

```
src/app/                 Expo Router routes (thin: read params, render a feature screen)
  -> src/features/       screens + TanStack Query hooks (queryKeys.ts, invalidateLedger)
     -> src/data/index.ts        picks the implementation from EXPO_PUBLIC_DATA_MODE
        -> src/data/contracts/   repository interfaces (the ONLY thing UI code depends on)
           |-> src/data/mock/      in-memory demo backend (mode "mock", default)
           |-> src/data/supabase/  real backend (mode "supabase")
                 -> Supabase Data API (PostgREST)  -> Postgres: RLS + RPC functions
                 -> Supabase Auth
src/domain/              pure money/split/balance logic + Zod schemas (unit tested)
supabase/migrations/     the database, as SQL migrations (source of truth for the schema)
supabase/tests/          database security tests (PGlite)
```

Boundaries (ESLint enforces part of this):

- Screens and features never import a backend SDK, mock fixtures or storage. They use the
  repositories exported from `@/data`.
- `src/data/supabase` is loaded only in Supabase mode (`require` inside `src/data/index.ts`),
  so demo builds and Jest never create a Supabase client.
- Money is always **integer centavos** (`bigint` in Postgres, `number` in TS, max
  100,000,000 = ₱1,000,000.00). Never use floats for money. Currency is PHP only.
- Dates are ISO-8601 UTC strings in the app, `timestamptz` in Postgres.

---

## 3. Security model (do not weaken)

1. **RLS is enabled on every table**, including the `private` schema.
2. **`anon` has no privileges at all.** Signed-out requests get `permission denied`.
3. **`authenticated` has `SELECT` only** on the public tables. Policies limit rows to rooms
   where the caller is an active member, via `private.my_room_ids()`.
4. **No direct `INSERT` / `UPDATE` / `DELETE` through the API.** Every write is a `public`
   RPC function that is `SECURITY DEFINER`, has `set search_path = ''`, checks
   `auth.uid()` itself (through `private.require_user()` / `private.require_membership()`),
   validates every input again, and writes the ledger and the activity feed in one
   transaction.
5. **The acting member always comes from the session**, never from a request parameter.
6. **`private` schema is not exposed** by the Data API. It holds join codes, the join-attempt
   log and helper functions. `authenticated` has `USAGE` on it only so RLS can call
   `private.my_room_ids()`; every other private function has `EXECUTE` revoked.
7. **Ledger is append-only.** Triggers allow only active → voided on `expenses` and
   `settlements`; ledger rows cannot be deleted, and `expense_shares` and `activity_events`
   cannot be updated. A deferred constraint trigger checks that shares add up to the expense
   amount and include the payer.
8. **Composite foreign keys** `(room_id, member_id)` make it impossible for a record to point
   at a member of another room.
9. **Non-members get `not_found`, not `forbidden`**, so room IDs can't be probed.
10. **Anonymous-auth users are refused** by `private.require_user()` (`is_anonymous` claim).
11. Sign-up metadata (`raw_user_meta_data.display_name`) is user-controlled: it is cleaned
    and used only as a display name. Never use `user_metadata` for authorization.
12. **Keys:** only the publishable key and project URL may be in the app
    (`EXPO_PUBLIC_SUPABASE_*` in `.env.local`, git-ignored). `src/config/env.ts` refuses to
    start with a `sb_secret_…` or `service_role` key. Never commit keys, tokens or the
    database password, and never print them in logs or chat.

13. **Default privileges:** since 2026-11-30, a new function in `public` gets no `EXECUTE`
    for `PUBLIC` or `anon` unless its migration grants it on purpose. Still write the explicit
    `revoke` / `grant` pair in every migration.
14. **Abuse limits** (BEFORE INSERT triggers): 10 new rooms per person per 24 hours, 30 active
    members per room, 120 expenses and 120 payments per member per hour. Retries with the
    same idempotency key are not counted.

The Supabase security advisor reports "Signed-In Users Can Execute SECURITY DEFINER
Function" for the RPCs callable by `authenticated`. That is expected: they are the write API.
The other expected warning is **leaked password protection off** (needs Supabase Pro;
deferred by the person on 2026-11-30). Any **new** warning or any error is not expected and
must be fixed.

---

## 4. Schema

Migrations (apply in order):

- `supabase/migrations/20261128103539_initial_schema.sql`: everything below.
- `supabase/migrations/20261128105348_add_foreign_key_indexes.sql`: covering FK indexes.
- `supabase/migrations/20261128112123_enforce_ledger_delete_protection.sql`: prevents even a
  privileged database session from deleting append-only ledger history.
- `supabase/migrations/20261128142320_other_expense_description.sql`: `expenses.description`
  (required for "other") and `create_expense(..., p_description text default null)`.
- `supabase/migrations/20261129070000_payment_reminders.sql`: push tokens, mute setting and
  the reminder log (all in `private`), plus the reminder RPCs. See "Payment reminders" below.
- `supabase/migrations/20261129160000_settlements_recorded_by_involved.sql`: replaces
  `create_settlement` so only the payer or the receiver can record a payment (rule 6a).
- `supabase/migrations/20261130090000_prelaunch_hardening.sql`: abuse limits (BEFORE INSERT
  triggers), voids take the room lock, and new `public` functions get no `EXECUTE` for
  `PUBLIC`/`anon` by default. No product rule changes.
- `supabase/migrations/20261130100000_account_deletion.sql`: `prepare_account_deletion()` for
  the `delete-account` Edge Function. See "Account deletion and abuse limits" below.

All eight are live on the hosted project (the last two pushed on 2026-11-30).

### Tables

| Table                     | Key columns                                                                                                                                                                                                                 | Notes                                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `public.profiles`         | `id` (= `auth.users.id`), `display_name`                                                                                                                                                                                    | Created by trigger `on_auth_user_created`. Readable by its owner only. Email stays in `auth.users`. |
| `public.rooms`            | `id`, `name` (2–60), `owner_user_id`, `created_at`                                                                                                                                                                          | `owner_user_id` is the creator; the owner _role_ lives in `room_members`.                           |
| `public.room_members`     | `id`, `room_id`, `user_id`, `display_name` (snapshot), `role` owner/member, `status` active/left/removed, `joined_at`                                                                                                       | One active membership per person per room; one active owner per room.                               |
| `public.expenses`         | `id`, `room_id`, `payer_member_id`, `category`, `meralco_billing`, `split_mode`, `amount_centavos`, `paid_at`, `description`, `note`, `external_reference`, `status`, `created_by_member_id`, `voided_*`, `idempotency_key` | Unique `(created_by_member_id, idempotency_key)`.                                                   |
| `public.expense_shares`   | `(expense_id, member_id)`, `room_id`, `amount_centavos`                                                                                                                                                                     | Snapshot at creation; never recalculated.                                                           |
| `public.settlements`      | `id`, `room_id`, `from_member_id`, `to_member_id`, `amount_centavos`, `method`, `paid_at`, `note`, `status`, `created_by_member_id`, `voided_*`, `idempotency_key`                                                          | A payment from → to.                                                                                |
| `public.activity_events`  | `id`, `room_id`, `actor_member_id`, `type`, `entity_id`, `amount_centavos`, `category`, `counterpart_member_id`, `created_at`                                                                                               | Feed rows; metadata is a safe snapshot.                                                             |
| `private.room_invites`    | `room_id` (PK), `code` (unique), `expires_at`, `max_uses`, `use_count`                                                                                                                                                      | One current code per room. Plain text on purpose: members re-view and share it.                     |
| `private.invite_attempts` | `user_id`, `attempted_at`                                                                                                                                                                                                   | Failed code lookups, for the rate limit.                                                            |

Enumerations (Postgres `check` constraints, mirrored in `src/domain/models.ts`):

- `category`: meralco, water, internet, groceries, rent, other
- `meralco_billing`: prepaid, postpaid (required only for meralco, null otherwise)
- `split_mode`: equal, none
- `method`: cash, gcash, maya, bank, other
- `status`: active, voided
- activity `type`: room_created, member_joined, expense_created, expense_voided,
  settlement_recorded, settlement_voided, invite_regenerated

### RPC functions (callable by `authenticated` only)

| Function                                                                                                                                                                                                            | Returns                                                           | Rules                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `create_room(p_name)`                                                                                                                                                                                               | `rooms` row                                                       | Caller becomes owner; first join code issued; `room_created` activity.                      |
| `preview_invite(p_code)`                                                                                                                                                                                            | `status, room_id, room_name, active_member_count, already_member` | Does not join.                                                                              |
| `join_room(p_code)`                                                                                                                                                                                                 | `status, room_id, room_name, owner_user_id, created_at`           | Joining a room you're already in returns it without using the code.                         |
| `get_room_invite(p_room_id)`                                                                                                                                                                                        | `room_id, code, expires_at, max_uses, use_count`                  | Any active member.                                                                          |
| `regenerate_room_invite(p_room_id)`                                                                                                                                                                                 | same                                                              | Owner only; old code stops working immediately.                                             |
| `create_expense(p_room_id, p_payer_member_id, p_category, p_meralco_billing, p_split_mode, p_amount_centavos, p_paid_at, p_participant_member_ids, p_note, p_external_reference, p_idempotency_key, p_description)` | `expenses` row (no shares; read them back)                        | See product rules.                                                                          |
| `void_expense(p_expense_id)`                                                                                                                                                                                        | void                                                              | Owner only. Voiding twice is a no-op.                                                       |
| `create_settlement(p_room_id, p_from_member_id, p_to_member_id, p_amount_centavos, p_method, p_paid_at, p_note, p_idempotency_key)`                                                                                 | `settlements` row                                                 | Caller must be `from` or `to` (`forbidden`). Can't exceed what is owed. Locks the room row. |
| `void_settlement(p_settlement_id)`                                                                                                                                                                                  | void                                                              | Owner only.                                                                                 |
| `get_room_balances(p_room_id)`                                                                                                                                                                                      | `debtor_member_id, creditor_member_id, amount_centavos`           | Members only.                                                                               |

`preview_invite` / `join_room` **return** a `status` (`ok`, `invalid_code`,
`expired_code`, `used_up`, `rate_limited`) instead of raising, so the failed-attempt record
is not rolled back.

### Payment reminders (manual push, no automatic reminders)

The person who is owed money taps **Remind** on a Balances card. The debtor gets a push:
title = room name, body = "Ana reminded you about ₱450.00". Tapping it opens Balances.

| Piece                                                                                        | Who can call               | What it does                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `private.push_tokens` (token PK, user_id, platform)                                          | nobody (RLS on, no grants) | Expo push tokens. A token re-registered by another account moves to it. Max 10 per person.                                                                                      |
| `private.notification_settings` (user_id, reminders_muted)                                   | nobody                     | Mute switch in Settings.                                                                                                                                                        |
| `private.payment_reminders`                                                                  | nobody                     | Log for cooldown and rate limit; `dispatched_at` set when sent.                                                                                                                 |
| `register_push_token(p_token, p_platform)` / `unregister_push_token`                         | authenticated              | Caller's own token only. Token must match `ExponentPushToken[...]`. Sign-out unregisters first.                                                                                 |
| `get_notification_settings()` / `set_reminders_muted(p_muted)`                               | authenticated              | Caller's own setting.                                                                                                                                                           |
| `get_reminder_cooldowns(p_room_id)`                                                          | authenticated (members)    | `to_member_id, next_allowed_at` for the caller's recent reminders ("Reminded" state).                                                                                           |
| `create_payment_reminder(p_room_id, p_to_member_id)`                                         | authenticated (members)    | Returns `status`: `ok`, `cooldown` (20 h per pair), `nothing_owed`, `unreachable` (muted / no phone). Raises `rate_limited` above 10 per sender per hour. Never returns tokens. |
| `claim_payment_reminder(id)` / `release_payment_reminder(id)` / `forget_push_tokens(text[])` | **service_role only**      | Used by the Edge Function: read tokens for one fresh, unsent reminder (once); undo a failed send; drop `DeviceNotRegistered` tokens.                                            |

Edge Function `supabase/functions/send-reminder` (Deno, `verify_jwt` on): calls
`create_payment_reminder` **with the caller's JWT** (so the database decides), then uses the
secret key only for `claim_payment_reminder`, sends through `https://exp.host/--/api/v2/push/send`
(optional `EXPO_ACCESS_TOKEN` secret for Expo enhanced push security) and releases the reminder
if nothing was delivered. Errors come back as `{ code, message }` with a `RepositoryErrorCode`.

App side: `src/features/notifications` (`push.native.ts` wraps expo-notifications; `push.ts`
is the web no-op). Permission is never requested at launch: a one-time soft card on Balances
("Get reminders from roommates") or the Settings switch asks first. The Android channel is
`reminders`.

### Account deletion and abuse limits (2026-11-30)

- `public.prepare_account_deletion()` (authenticated): for each active membership of the
  caller, locks the room, marks the membership `left` and `member`, and if they owned the room
  makes the longest-standing active member the owner (`room_members.role` and
  `rooms.owner_user_id`); a room with nobody left keeps its records and no owner. Renames every
  membership of the caller to "Former roommate" and deletes their push tokens, notification
  setting and sent reminders. Safe to run twice.
- Edge Function `supabase/functions/delete-account` (`verify_jwt` on): reads the user from the
  JWT with `auth.getUser`, calls `prepare_account_deletion` as the caller, then
  `auth.admin.deleteUser` with the secret key. Deleting `auth.users` cascades to the profile,
  sessions and join-code attempts and nulls `room_members.user_id` / `rooms.owner_user_id`.
  Ledger rows are never touched. App: Settings > Delete account, and on the room choice screen.
- Deployed 2026-11-30. `send-reminder` was redeployed the same day with
  `@supabase/supabase-js` pinned to 2.119.2 (was `@2`). Both functions keep `verify_jwt` on
  in `supabase/config.jsonc`.
- Abuse limits (BEFORE INSERT triggers, `20261130090000_prelaunch_hardening.sql`): 10 new rooms
  per person per 24 hours, 30 active members per room, 120 expenses and 120 payments per member
  per hour (`rate_limited` / `validation`). Voids take the same room lock as payments.

### Error convention

RPC errors use `SQLSTATE P0001` with `HINT` set to a `RepositoryErrorCode`:
`not_found`, `forbidden`, `validation`, `invalid_code`, `expired_code`, `already_exists`,
`rate_limited`, `email_not_confirmed`, `invalid_credentials`, `network`. The message is
written for people (short, plain English) and is shown on screen. Raise errors with
`perform private.fail('<code>', '<message>');`.
`src/data/supabase/errors.ts` maps these; unknown errors get a generic message so internal
details never reach the screen.

---

## 5. Product rules (enforced in the database and mirrored in `src/domain`)

Decided by the person (see the decision log). Change them only when the person asks.

1. Equal split uses integer division; leftover centavos go to the **payer's** share.
   ₱100.00 among 3 → others ₱33.33, payer ₱33.34.
2. The **payer must be in the split**. No duplicates; every participant must be an active
   member of the room.
3. `split_mode = none` ("no split", a prepaid Meralco turn): one share for the payer, so
   nobody owes anything.
4. Meralco expenses need `prepaid` or `postpaid`. **Postpaid can't be `none`.**
   4a. **"Other" expenses need a description** (what it was for, 2–60 characters). Every other
   category stores no description (a sent one is dropped). The app shows it as the title.
5. `paid_at` can't be more than 5 minutes in the future or before 2000-01-01.
6. **Payments can't be more than what the sender currently owes the receiver** (overpayments
   blocked). Nothing owed → "Nothing is owed between these two right now."
   6a. **Only the two people in a payment can record it**: the caller must be the sender or
   the receiver (`forbidden`: "Only the person who paid or who got paid can record this
   payment."). Everyone can still see every balance in the room; others' balances are
   view-only (decided 2026-11-29).
7. **Only the room owner can void** expenses and payments. There is no editing.
8. Balances: each non-payer share is debt to the payer; active settlements reduce debt;
   voided records are ignored; netting is **per pair only** (no multi-person simplification).
   Same logic in `private.room_balances()` and `src/domain/calculateBalances.ts`.
9. Join codes: 6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, valid **24 hours**,
   **6 uses**, cryptographically random. Input is normalised (uppercase, spaces and dashes
   removed).
10. Join-code guessing limit: **8 failed lookups per 15 minutes per person** (provisional).
11. Text: control characters removed, whitespace collapsed, trimmed. Room name 2–60, display
    name 2–40, note ≤ 200, reference ≤ 64.
12. No rotation / turn tracking. No postpaid billing month or due date.
13. Retries: every create carries an `idempotency_key` (UUID); the same key returns the
    record that was already saved.

Still open (keep current defaults, don't build without asking): receiver confirmation of
payments, leaving a room / removing members / transferring ownership (statuses exist, no
functions yet), data retention after account deletion, final app ID (`com.myroomie.app` is a
placeholder).

Decided 2026-11-30, **account deletion**: rooms and their records stay; the deleted person is
shown as "Former roommate"; if they owned a room, ownership passes to the earliest-joined active
member. Built in `prepare_account_deletion` + the `delete-account` Edge Function.

---

## 6. Flows

### Sign up and sign in

1. Register screen → `auth.register` → `supabase.auth.signUp({ email, password,
options: { data: { display_name } } })`.
2. Trigger `private.handle_new_user` creates `public.profiles` (cleaned name; falls back to
   the email's local part, then "Roommate").
3. **Hosted setting today: Confirm email is off** (deferred on 2026-11-30 until there is a
   domain and custom SMTP), so `signUp` returns a session and the person is signed in at once.
   Once it is turned on: `signUp` returns no session. The adapter throws
   `email_not_confirmed` with "We sent a confirmation link to …". The same answer is given
   whether or not the email was already registered (no account enumeration).
4. Sign in → `signInWithPassword` → load profile → `User { id, displayName, email }`.
5. At launch `SessionProvider` calls `auth.restoreSession()`: saved session → `getUser()`
   check with the server (revoked → local sign-out; offline → use only the saved display-only
   session fields and stay signed in). The splash stays up meanwhile. `onSessionEnded` signs
   the app out when Supabase emits `SIGNED_OUT`.
6. Sign-out uses Supabase's `local` scope: it clears this device first and does not
   unexpectedly revoke sessions on every other device.
7. Password rules: min 8, at least one letter and one digit (Zod in `src/domain/schemas.ts`
   and the Auth setting must match).

### Create and join a room

1. `create_room` → room + owner membership + invite + activity.
2. Owner (or any member) opens Invites → `get_room_invite` → shares the code.
3. Joiner enters a code → `preview_invite` (shows room name, member count) → confirm →
   `join_room` (locks the invite row, `use_count + 1`, new member, `member_joined`).

### Record an expense

1. Form validates with `expenseFormSchema` (UX only). Choosing "Other" asks "What was it for?"
   (`p_description`); the adapter sends that parameter only for "other".
2. `create_expense` re-checks everything, computes shares, inserts expense + shares +
   `expense_created` in one transaction. The adapter reads the expense back with its shares.
3. The feature hook calls `invalidateLedger()` so expenses, settlements, balances and
   activity refetch.

### Record a payment

1. The caller is always one side. From a balance card the pair is fixed ("You paid Ana");
   from the Payments button the caller picks "I paid" or "I got paid", then the other person.
   Balance cards between two other people have no Record payment button.
2. Form shows the current owed amount from `get_room_balances`.
3. `create_settlement` checks the caller is `from` or `to`, locks the room row, recomputes
   what `from` owes `to`, rejects overpayment, inserts + `settlement_recorded`.

### Void

Owner only → `void_expense` / `void_settlement` → status voided + `*_voided` activity →
`invalidateLedger()`.

### Screens built only from reads

Home's overview, the Meralco page (`/meralco`) and the Activity tab (list, calendar, filters,
month totals) are computed on the device from the reads below. They need no extra tables,
functions or grants. Any future server-side summary must keep the same member-only RLS.

### Reads (all through RLS)

| Repository call                                  | Query                                                                                    |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `rooms.listForUser`                              | `rooms` ordered by `created_at`                                                          |
| `rooms.listMembers`                              | `room_members` by `room_id` (includes left/removed for history names)                    |
| `expenses.list` / `getById` / `getLatestMeralco` | `expenses` with `expense_shares!expense_shares_expense_fkey(member_id, amount_centavos)` |
| `settlements.list`                               | `settlements` by `room_id`                                                               |
| `activity.list`                                  | `activity_events` by `room_id`, newest first, max 200                                    |
| `balances.getRoomBalances`                       | RPC `get_room_balances`                                                                  |

---

## 7. App side (`src/data/supabase`)

| File                                       | Purpose                                                                                                                                             |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `client.ts`                                | `createSupabaseClient(url, publishableKey)`: persisted session, `detectSessionInUrl: false`, token refresh only while the app is in the foreground. |
| `authStorage.native.ts` / `authStorage.ts` | Session storage: `expo-sqlite/localStorage/install` on Android/iOS, `window.localStorage` on web.                                                   |
| `repositories.ts`                          | `createSupabaseRepositories(client)`: implements every contract in `src/data/contracts`.                                                            |
| `mappers.ts`                               | Row types, column lists and snake_case → domain mapping.                                                                                            |
| `errors.ts`                                | `toRepositoryError`, `unwrap`.                                                                                                                      |
| `__tests__/adapters.test.ts`               | Error mapping, mappers, secret-key guard.                                                                                                           |

Configuration (`.env.local`, git-ignored; template in `.env.example`):

```
EXPO_PUBLIC_DATA_MODE=supabase        # or "mock" for demo data
EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

If you add a repository method: add it to `src/data/contracts`, implement it in **both**
`src/data/mock/mockBackend.ts` and `src/data/supabase/repositories.ts`, and keep the mock's
rules identical to the database's.

---

## 8. Workflow for schema changes

1. Read `.claude/skills/supabase/SKILL.md` and the relevant
   `.claude/skills/supabase-postgres-best-practices/references/*.md`. Check
   `https://supabase.com/changelog.md` for breaking changes. Supabase docs pages can be
   fetched as Markdown by adding `.md` to the URL.
2. Create a migration file with the CLI (never invent the filename):
   `npm run db:new -- <descriptive_name>`. **Never edit a migration that is already applied**
   (`npx supabase migration list --remote`); add a new one.
3. Write the SQL following the checklist below.
4. Add tests to `supabase/tests/database.test.mjs` and run `npm run test:db`.
5. Run the full gate: `npm run check` (typecheck, lint, Prettier, Jest, database tests).
6. Apply: `npx supabase db push --remote --dry-run`, then `npm run db:push -- --yes`.
   This changes the live database: get the person's OK first. Read-only queries need
   `npx supabase db query --remote --read-only "<sql>"`.
7. Run advisors: `npx supabase db advisors --remote --type all --level info`. No errors and
   no new warnings.
8. Update `BACKEND.md`, `docs/obsidian/Architecture/Backend (Supabase).md`, the decision log
   and the progress log.

### SQL checklist

- New table in `public`: `enable row level security`, `revoke all ... from public, anon,
authenticated`, then `grant select ... to authenticated` only if members should read it,
  plus a `to authenticated` select policy using `room_id in (select private.my_room_ids())`
  (wrap functions in `select` so they run once).
- Writes: a new `SECURITY DEFINER` RPC with `set search_path = ''`, fully qualified names,
  `private.require_membership()` / `require_user()` first, server-side validation, and
  `private.record_activity()` where the feed should show it. Then
  `revoke execute ... from public, anon` and `grant execute ... to authenticated`.
- Helpers go in `private` with `EXECUTE` revoked from `public, anon, authenticated`.
- No `user_metadata` in authorization. No views without `security_invoker = true`.
- Money columns `bigint` with range checks; text columns with length and control-character
  checks; enumerations as `check` constraints.
- Index every foreign key and every column used in a policy.
- Keep `private.room_balances()` and `src/domain/calculateBalances.ts` identical.

---

## 9. Commands

```bash
npm run test:db                 # database security tests (no Docker)
npm run test:db:live-anon       # read-only live check: public key cannot read or write
npm run check                   # typecheck + lint + Prettier + Jest + database tests
npm run db:new -- <name>        # new migration file
npx supabase migration list --remote
npx supabase db push --remote --dry-run
npm run db:push -- --yes        # apply to the linked hosted project (ask first)
npx supabase db advisors --remote --type all --level info
npx supabase functions deploy send-reminder   # deploy the Edge Function (ask first)
npx supabase functions deploy delete-account  # deploy the Edge Function (ask first)
npx expo start                  # run the app (Expo Go; push needs a development or APK build)
```

Docker is installed but usually not running, so `supabase start` / `supabase test db` are
not part of the normal workflow; use `npm run test:db`.

---

## 10. Suggested next backend work

Ask the person before starting anything that is still an open question.

1. End-to-end test with a real account in Expo Go (sign up → confirm → room → expense →
   payment → void).
2. Before promoting the app publicly: custom SMTP, then Confirm email on (deferred
   2026-11-30, no domain yet). Leaked-password protection needs Supabase Pro (deferred). The
   rest of hosted Auth (password min 8 with letters and digits, anonymous sign-ins off) is set.
3. Friendlier "check your email" screen after sign-up (today it is an inline message), and
   a password reset flow (needs deep links: `myroomie://`).
4. Remember the last open room across launches.
5. Leave room / remove member / transfer ownership, once the rules are decided.
6. Data retention period after account deletion, once decided (deletion itself is built).
7. Realtime updates for the room (Supabase Realtime with RLS) instead of refetch-on-focus.
8. Generated database types (`npx supabase gen types typescript --linked`) to replace the
   hand-written row types in `mappers.ts`.
