---
tags: [progress]
---

# Progress log

## 2026-11-28: Overview banner, Meralco page, calendar

- Home hero replaced by `RoomOverviewCard`; `MeralcoScreen` at `/meralco`; `CalendarScreen` as
  a fifth tab. Domain helpers in `src/domain/calendar.ts` and `summarizeMeralco` in
  `insights.ts`, with unit and screen tests (94 app tests pass). Checked in the web preview
  at phone size with demo data.
- The "Other" description migration is still not on the live project (my push was blocked by
  a permission check); run `npm run db:push -- --yes` to apply it.

## 2026-11-28: Required description for "Other" expenses

- Checked the live project read-only: the three earlier migrations are applied and match the
  local files; RLS is on for every table.
- New migration `20261128142320_other_expense_description.sql`, plus database, schema and
  mock tests (27 database tests, 86 app tests pass). **Not pushed to the live project yet**:
  waiting for the person's OK. Until it is pushed, "Other" expenses fail in Supabase mode;
  the other categories keep working.

## 2026-11-28: Hosted Auth development setting

- Confirmed the linked Roomie Supabase project is `ACTIVE_HEALTHY`; all three migrations are
  present in production. No additional backend-server activation is required.
- Email/password authentication remains enabled, but **Confirm email was turned off temporarily
  for development** because Supabase's built-in hosted email service blocked test delivery and
  then reached its email rate limit.
- Before public release, configure custom SMTP, turn Confirm email back on, and test registration,
  confirmation links, sign-in and password recovery end to end.
- Expanded the Supabase adapter's Auth error mapping so unauthorized email delivery and disabled
  email registration show actionable messages instead of a generic failure. Focused tests,
  typecheck and Expo lint pass.

## 2026-11-28: Backend adapter and live-access hardening

- Supabase logout now uses local scope, so signing out clears the current device without
  unexpectedly revoking every other device session.
- Offline session restoration now uses cleaned, display-only fields from the saved session
  instead of making a second failing profile request and returning signed-out state.
- Pinned `@supabase/supabase-js` to 2.119.2. Added two adapter tests (82 app tests total).
- Added a read-only live smoke test proving the publishable/anonymous key cannot read rooms or
  call `create_room`; it passes against the linked production project.
- Hosted security/performance advisors report no errors. Expected warnings remain for the ten
  authenticated RPC endpoints; unused-index notices are expected on the new, nearly empty
  project. The ledger-delete migration was subsequently applied and verified in production.

## 2026-11-28: Ledger delete protection

- Added a follow-up migration so expenses, settlements, expense shares and activity events
  cannot be deleted, even by a privileged database session. API roles already had no delete
  grants; this completes the documented append-only invariant as defense in depth.
- Extended the database security test to cover all four delete attempts. All 26 database tests
  pass locally. The migration was applied to the hosted project and confirmed in its migration
  history; the post-deployment advisor and live anonymous-access checks pass.

## 2026-11-28: App connected to Supabase

- `src/data/supabase` implements every repository contract on Supabase; `.env.local` points
  the app at the hosted project (`EXPO_PUBLIC_DATA_MODE=supabase`). Demo mode still works.
- Saved sign-ins restore at launch. Register asks for letters + numbers to match Supabase Auth.
- Checks: typecheck, lint, Prettier, 80 Jest tests, 26 database tests, Android bundle export.
  Live web check: sign-in screen loads with no demo banner and a wrong password shows
  "Email or password is incorrect". Not yet tested with a real account on a phone.

## 2026-11-28: Supabase schema

- Supabase plugin and skills installed for the project. Schema with RLS, RPC functions,
  triggers and grants in `supabase/migrations`. 26 database security tests pass
  (`npm run test:db`); the 72 app tests still pass.
- Applied both migrations to the hosted project (Sydney, created 2026-11-28) with
  `npm run db:push`. Live check: RLS on all 9 tables, `authenticated` read-only, `anon` no
  access, sign-up trigger present. Advisors: no errors; the only warnings are the 10 intended
  RPC functions. Foreign-key indexes added from the performance advisor.
- Next: hosted auth settings in the dashboard, then the Supabase repository implementation.

## 2026-11-28: Meralco types and mascot

- Prepaid/postpaid choice and split / no-split turns on Add Meralco, shown on Home, History
  and Details. Mascot Roomie added. 60 tests pass.

## 2026-11-28: Visual refresh

- New Calm Dusk theme and Nunito font pairing; Home, sign-in, headers, tabs and category
  colours refreshed; quick-action tiles and gradient hero cards added.

## 2026-11-27: Frontend prototype, first pass

- Created the Expo project (SDK 58) in this repository.
- Steps 1–4 of FRONTEND_ARCHITECTURE.md §16 built: shell, domain + mock layer, Meralco flow,
  balances and settlements, general expenses, activity, settings, members, invites.
- Step 5 quality pass: loading/empty/error states, accessibility labels, keyboard handling,
  duplicate-submit guards, dev failure switch, README.
- Checks: type check, lint, Prettier and Jest all pass. Android bundle exports.

Next: see [[Roadmap]].
