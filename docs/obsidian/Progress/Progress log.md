---
tags: [progress]
---

# Progress log

## 2026-11-30: Pre-launch audit, account deletion, marketing

- Security audit: migration `20261130090000_prelaunch_hardening.sql` (abuse limits, void lock,
  default function privileges) and app config hardening (`app.config.ts`, `src/config/env.ts`,
  dev-only Rumi playground). Committed in `33c5676`.
- Account deletion: migration `20261130100000_account_deletion.sql`, Edge Function
  `delete-account`, `DeleteAccountDialog` in Settings and on the room choice screen, mock backend
  and database tests.
- Live: both migrations pushed, `delete-account` deployed, `send-reminder` redeployed (pinned
  supabase-js). Confirmed both functions are active with `verify_jwt` on.
- Deferred by the person: Confirm email + custom SMTP, leaked password protection (Pro).
- Skills: Open Design and HeyGen HyperFrames skills added to `.claude/skills` (commit `49d98a5`).
- Marketing: 5 posters in `posters/`, 55s teaser in `video/` (not yet committed).
- `RELEASE_CHECKLIST.md` lists what is left before the store. Daily note: [[2026-11-30]].

## 2026-11-29: APK fixes and payment rules

- Keyboard: `react-native-keyboard-controller` 1.22.7 in `Screen` (fields stay above the
  keyboard in the APK, footer rides on the keyboard). New native dependency.
- Android Back: tab history, predictive Back off.
- Subtitles trimmed across lists; Activity month panel categories are tappable filters.
- Record payment: only the people involved; others' balances view-only; compact Record payment
  and Payments buttons (`Button` gained `size="sm"` and `variant="tonal"`).
- Migration `20261129160000_settlements_recorded_by_involved.sql` written; push with
  `npm run db:push` (with the reminders migration if it isn't live yet).
- Checks: type check, lint, Prettier, 97 Jest tests, 37 database tests pass. Test the keyboard
  and Back fixes on a new preview APK; Expo Go can't show them.

## 2026-11-29: Payment reminders (built, not yet deployed)

- Migration `20261129070000_payment_reminders.sql`, Edge Function `send-reminder`,
  `NotificationRepository` (mock + Supabase), `src/features/notifications`, Remind button on
  `BalanceCard`, soft permission card on Balances, Settings switch, Reanimated toast.
- Database tests: 36/36 pass. Type check passes (with an expo-notifications stub).
- Still to do: install expo-notifications, Firebase + EAS credentials, push the migration,
  deploy the function, test on an APK.

## 2026-11-29: Activity tab, motion, list clean-up

- History and Calendar merged into one **Activity** tab (`ActivityScreen`, `EntryList`,
  `MonthCalendar`, `MonthPanel` in `src/features/activity`): List / Calendar switch, shared
  filters and month panel, Add expense at the top. Home's "See all" opens it.
- Filters are flat dropdown buttons (`SelectField`) opening the native @expo/ui sheet; the
  @expo/ui Picker was dropped because Android draws it as an outlined text field.
- Motion tokens (`motion.ts`), `PressableScale`, sliding `SegmentedControl`, month slides, list
  reflow; all follow reduce motion.
- Removed the totals and "N records" subtitles from the Activity list; unpadded cards now clip
  their rows so the corners stay round.
- 96 app tests, 27 database tests, typecheck and lint pass. Checked in the web preview at phone
  size; not yet felt on a real device.

## 2026-11-28: Overview banner, Meralco page, calendar

- Home hero replaced by `RoomOverviewCard`; `MeralcoScreen` at `/meralco`; `CalendarScreen` as
  a fifth tab (later merged into Activity, see 2026-11-29). Domain helpers in `src/domain/calendar.ts` and `summarizeMeralco` in
  `insights.ts`, with unit and screen tests (94 app tests pass). Checked in the web preview
  at phone size with demo data.
- The person pushed the "Other" description migration to the live project; all four migrations
  match. Advisors show no errors and only the expected warnings (10 RPC endpoints, leaked-password
  protection off).

## 2026-11-28: Required description for "Other" expenses

- Checked the live project read-only: the three earlier migrations are applied and match the
  local files; RLS is on for every table.
- New migration `20261128142320_other_expense_description.sql`, plus database, schema and
  mock tests (27 database tests, 86 app tests pass). Applied to the live project the same day.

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
