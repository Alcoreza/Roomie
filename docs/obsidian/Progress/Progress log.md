---
tags: [progress]
---

# Progress log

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
