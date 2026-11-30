---
tags: [architecture, backend, security]
updated: 2026-11-30
---

# Backend (Supabase)

Schema: the ordered SQL files under `supabase/migrations/`. The initial schema is followed by
foreign-key indexes, trigger protection that prevents privileged deletion of ledger history,
`expenses.description` (required for the "other" category, 2–60 characters), payment
reminders, payer-or-receiver payments, pre-launch hardening and account deletion (8
migrations, all live on 2026-11-30).
Tests: `supabase/tests/database.test.mjs` (`npm run test:db`, in-memory Postgres, no Docker).
Hosted: linked with `npx supabase link`; apply new migrations with `npm run db:push`.
The Supabase advisor warns that signed-in users can run the `SECURITY DEFINER` RPCs. That
is intended: they are the write API and check the caller themselves. The only other expected
warning is leaked password protection (needs Pro, deferred).

## Security model

The app is public, so the database is the security boundary. Client checks are only UX.

- **RLS on every table.** `anon` gets nothing. `authenticated` gets `SELECT` only, limited to
  rooms where the caller is an active member (`private.my_room_ids()`).
- **No direct writes.** Nobody can insert, update or delete through the Data API. Every write is
  an RPC function: `SECURITY DEFINER`, empty `search_path`, checks `auth.uid()` itself,
  validates every input again, and writes ledger + activity in one transaction.
- **Private schema** (not exposed): join codes, failed join attempts, helper functions.
- **Append-only ledger.** Expenses and payments can only go from active to voided (trigger).
  Shares and activity rows can't change. Shares must add up to the amount (checked at commit).
- **Same-room references.** Composite foreign keys mean a record can only point at members of
  its own room.
- **Not found, not forbidden.** Non-members get "couldn't find that room", so room IDs can't be
  probed.
- **Anonymous sign-ins refused** by the RPCs even if someone turns them on.
- Sign-up metadata (`display_name`) is user-controlled, so it is only a display name, never
  used for authorization.
- **Abuse limits** (2026-11-30): 10 new rooms per person per day, 30 active members per room,
  120 expenses and 120 payments per member per hour. Voids take the room lock.
- **Default privileges:** new `public` functions get no `EXECUTE` for `PUBLIC`/`anon`.

## Account deletion (2026-11-30)

Settings > Delete account calls the `delete-account` Edge Function (`verify_jwt` on). It runs
`prepare_account_deletion()` as the caller, then deletes the Auth user with the secret key.

- Rooms and ledger records stay. The person's memberships become `left` and show as "Former
  roommate".
- Owned rooms pass to the earliest-joined active member; an empty room keeps its records.
- Push tokens, the mute setting and sent reminders are deleted.

## Tables

| Table                     | Notes                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `profiles`                | id = auth user, display name. Readable by its owner only. Email stays in `auth.users`.                                               |
| `rooms`                   | name, creator.                                                                                                                       |
| `room_members`            | role owner/member, status active/left/removed, display-name snapshot. One active membership per person per room, one owner per room. |
| `expenses`                | integer centavos, category, Meralco billing, split mode, note, reference, void fields, idempotency key.                              |
| `expense_shares`          | snapshot of each person's share.                                                                                                     |
| `settlements`             | from, to, amount, method, void fields, idempotency key.                                                                              |
| `activity_events`         | feed rows with a safe snapshot (amount, category, counterpart).                                                                      |
| `private.room_invites`    | one code per room: 24 h, 6 uses.                                                                                                     |
| `private.invite_attempts` | failed code lookups, for the rate limit.                                                                                             |

## RPC functions (signed-in users only)

| Function                                   | Rule                                                                                                                                                      |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `create_room(name)`                        | caller becomes owner; first code issued                                                                                                                   |
| `preview_invite(code)` / `join_room(code)` | return `status`: ok, invalid_code, expired_code, used_up, rate_limited. 8 failed lookups per 15 min per person. Joining twice doesn't use the code twice. |
| `get_room_invite(room_id)`                 | any active member (they can share it)                                                                                                                     |
| `regenerate_room_invite(room_id)`          | owner only; old code stops working                                                                                                                        |
| `create_expense(...)`                      | payer in the split, equal split with leftover to payer, Meralco needs prepaid/postpaid, postpaid can't be no-split, paid time not in the future           |
| `void_expense(id)` / `void_settlement(id)` | owner only                                                                                                                                                |
| `create_settlement(...)`                   | caller must be the payer or the receiver; can't be more than currently owed; room row locked so two payments can't both pass                              |
| `get_room_balances(room_id)`               | pairwise, netted per pair, same as `calculateBalances.ts`                                                                                                 |

The member recording a record is always taken from the session, never from the request.
Errors use SQLSTATE `P0001` with `hint` = the app's `RepositoryErrorCode`.

## Auth settings for the hosted project (set in the dashboard)

Local `supabase/config.jsonc` already has these; the hosted project needs them set by hand.
The current hosted-development setting intentionally differs where noted:

- **Development only:** email/password authentication is enabled, but **Confirm email is
  currently off** so account creation can be tested without the hosted provider's restricted
  email service.
- **Before promoting publicly:** configure custom SMTP, turn Confirm email back on, and verify
  the complete confirmation-link flow. Deferred on 2026-11-30 (no domain yet). Secure password
  change should remain on.
- Minimum password length 8, letters and digits.
- Anonymous sign-ins off. Manual linking off.
- Leaked password protection: needs Supabase Pro, deferred on 2026-11-30.
- Data API exposes `public` only; GraphQL not needed.

## Keys

- Publishable key and project URL are public and go in `.env.local` as `EXPO_PUBLIC_*`.
- The secret / service-role key and database password never go in the app or the repo.

## App side (`src/data/supabase`)

- `client.ts`: one client with the publishable key. Session stored with `expo-sqlite`
  localStorage on Android/iOS (Expo's recommendation), browser localStorage on web. Token
  refresh only runs while the app is in the foreground.
- `repositories.ts`: the repository contracts. Reads are selects; writes are RPCs. The acting
  member is never sent; the server takes it from the session.
- `errors.ts`: maps RPC `hint` codes to `RepositoryError`; unknown errors get a generic message.
- Turn it on with `EXPO_PUBLIC_DATA_MODE=supabase` plus URL and publishable key in
  `.env.local` (git-ignored). `src/config/env.ts` refuses to start with a secret key.
- Saved sign-ins are restored at launch (checked with the server), and the app signs out
  locally when the session ends.
- With the current development setting, sign-up creates a session immediately. In production,
  after custom SMTP and Confirm email are enabled, the Create account screen will show "we sent
  a confirmation link" and the person signs in after confirming.

## Not built yet

- Leaving a room, removing a member, transferring ownership by choice (only automatic on
  account deletion).
- Realtime updates.

See [[Data layer]], [[Decision log]], [[Open questions]].
