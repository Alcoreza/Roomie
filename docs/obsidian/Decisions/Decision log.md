---
tags: [decisions]
---

# Decision log

Use one entry per decision. Newest at the top. Template: [[ADR template]].

## 2026-11-30: Account deletion keeps rooms; ownership passes on

- Decided by the person. Deleting an account never deletes rooms or ledger records, because
  roommates still need the history. The person's memberships become `left` and are renamed
  "Former roommate"; their push tokens, mute setting and sent reminders are deleted.
- If they owned a room, the earliest-joined active member becomes the owner. A room with nobody
  left keeps its records and has no owner.
- In the app: Settings > Delete account (also on the room choice screen). Server:
  `prepare_account_deletion()` (migration `20261130100000`) and the `delete-account` Edge
  Function, which deletes the Auth user with the secret key. Live on 2026-11-30.
- Still open: how long data is kept after deletion ([[Open questions]] 5).

## 2026-11-30: Pre-launch hardening (security audit)

- Abuse limits, because Supabase has no per-user API rate limit: 10 new rooms per person per
  24 hours, 30 active members per room, 120 expenses and 120 payments per member per hour
  (BEFORE INSERT triggers, migration `20261130090000`). Generous for real roommates.
- Voids take the same room lock as payments, so a payment can't slip past the no-overpayment
  check while an expense is being voided.
- New `public` functions get no `EXECUTE` for `PUBLIC`/`anon` by default.
- App config: release builds refuse to start without `EXPO_PUBLIC_DATA_MODE` (no shipping the
  demo by accident); unused Android permissions blocked; Android cloud backup off (the session
  must not move to another phone); iOS export compliance declared; Rumi playground only in
  development builds. `send-reminder` pins `@supabase/supabase-js` 2.119.2 and was redeployed.
- No product rules changed.

## 2026-11-30: Email confirmation and leaked password protection deferred

- The person's choice. Confirm email and custom SMTP wait until there is a domain; they must be
  on before the app is promoted publicly (and before a forgot-password flow).
- Leaked password protection needs Supabase Pro, so it stays off for now. It is the one
  expected advisor warning besides the RPC endpoints.
- Tracked in `RELEASE_CHECKLIST.md` at the repo root.

## 2026-11-30: More design and video skills in the repo

- Added to `.claude/skills` from Open Design: animate, review-animations, emil-design-eng,
  motion-design, video-hyperframes, mockup-device-3d, frame-logo-outro, poster-hero and
  magazine-poster.
- HeyGen's official hyperframes, hyperframes-cli and hyperframes-registry replace Open Design's
  hyperframes skill.
- Use them with impeccable and ui-ux-pro-max when revising UI, motion or marketing assets.

## 2026-11-30: Marketing posters and teaser video

- Five posters in `posters/` (Home, Add expense, Meralco, Split, Balances), feed 1080×1350 and
  story 1080×1920, built from real app screenshots. Sources in `posters/source`.
- A 55-second teaser in `video/` (HyperFrames), vertical and landscape cuts generated from one
  script: `node video/build.mjs`. Renders in `video/renders`.
- Music: "Sunny Acoustic Pop" from Pixabay under the Pixabay Content License (free for
  commercial use, no attribution required; the track can't be redistributed on its own).

## 2026-11-29: Manual payment reminders (push)

- Agreed with the person: a **Remind** button on each Balances card where someone owes the
  current user. It sends a push ("Ana reminded you about ₱450.00"). No automatic or scheduled
  reminders.
- About once a day per pair (20-hour cooldown), max 10 reminders per sender per hour, enforced
  in the database. A Settings switch mutes reminders (server-side, all phones).
- Push via Expo Push API from the `send-reminder` Edge Function; tokens never leave the server.

## 2026-11-28: History and Calendar become one "Activity" tab

- Agreed with the person: both show past payments, so one tab (`/activity`) with a List /
  Calendar switch. Both views share the month (navigated in the summary panel), the Show /
  Category / Person filters and the panel (room spent, your share, paid back, category bar).
  "Add expense" sits at the top. Balances stays a separate tab. Four tabs now.
- Motion, per the expo-animation skill: shared tokens in `components/ui/motion.ts` (strong
  ease-out, at most 250ms, all following the system reduce-motion setting). Sliding pill on
  the switch; filter values crossfade, chevrons turn, the sheet is native; months slide in from
  the side navigated to; list groups fade and reflow; press feedback (3% scale, 120ms) on
  buttons and filter controls; day cells ease colour and scale.

## 2026-11-28: Flat dropdown filters, livelier History and Calendar

- Requested by the person: filter text was truncated and wrapped, and outlined controls looked
  like slop. `SelectField` is now a flat filled button (label + value on one line, chevron, no
  border) that opens an @expo/ui `BottomSheet` with the options. Short labels everywhere.
- History: the accent panel shows this month's spend, your share and a category breakdown bar
  with labelled amounts. Filters: Category and Paid by.
- Calendar: month navigation and month totals (spent, paid back, busiest day) sit in the accent
  panel; days are tinted in three steps by how much was recorded (with a Less/More key); the
  month list is grouped under day badges.
- Guidance used: impeccable (colorize, delight, layout, craft floor), ui-ux-pro-max (expense
  splitter: flat, block-based, category colour), expo-ui (BottomSheet), expo-animation.

## 2026-11-28: Home overview, Meralco page and room calendar

- Requested by the person. Home's accent panel is now a room overview (what you owe or are
  owed and to whom, room spending and your share this month); tapping it opens Balances.
- Meralco has its own page (`/meralco`): latest load, this month's spend, number of loads,
  usual gap between loads, every load, and the Add Meralco button. Home links to it.
- New Calendar tab: every expense and payment on the day it was paid, visible to all members.
  Filters (dropdowns, changed from pills at the person's request on 2026-11-28): Show
  (everything / expenses / payments), Category (turned off for payments) and Person (paid,
  received or has a share). `SelectField` wraps the native @expo/ui menu Picker.
  Expenses are a filled dot, payments a ring, so shape and not only colour tells them apart.
  Read-only, built on the existing member-only reads: no new tables or functions.

## 2026-11-28: "Other" expenses need a description

- Requested by the person. `expenses.description` is required (2–60 characters) when the
  category is "other" and always empty for the other categories. Enforced by a check
  constraint and by `create_expense`, mirrored in the Zod form schema and the mock backend.
- The description is shown as the expense's title in history and on the detail screen.
- `create_expense` takes it as a new last parameter with a default, so older calls still work
  for every category except "other".

## 2026-11-28: Supabase backend, writes only through RPC functions

- Requested by the person: Supabase, set up securely because the app will be public.
- Tables are read-only to signed-in members (RLS); anon gets nothing. Every write is a
  `SECURITY DEFINER` RPC with its own `auth.uid()` checks, so the rules in [[Domain rules]]
  (payer in split, no overpayment, owner-only void, Meralco billing) can't be skipped by
  calling the API directly. Details: [[Backend (Supabase)]].
- Join codes are stored in plain text in a private, unexposed table, not hashed: every member
  can view and share the room's code on the Invites screen, which a hash can't support. They
  are protected by expiry, use limits and a lookup rate limit (8 failures / 15 min / person).
- The Supabase plugin (MCP + skills) is enabled for this project in `.claude/settings.json`;
  its two skills are also copied into `.claude/skills`.
- Supabase CLI 3.4.0 and PGlite are pinned dev dependencies. `npm run test:db` checks the
  security rules without Docker.

## 2026-11-28: Native audit fixes (impeccable audit 13/20)

- One icon set: SF Symbols on iOS, Material Symbols on Android/web via expo-symbols, matching
  the native tab bar. Phosphor and expo-linear-gradient removed.
- Material ripple on every tappable surface on Android; haptic tick on iOS only.
- Predictive Back enabled on Android; iPad support enabled (centred, width-capped layout).

## 2026-11-28: Quieter, modern pass (impeccable skill, Operate mode)

- The person found the previous pass "slop". Following the impeccable skill's Operate-mode,
  quieter and craft-floor guidance: removed drifting background shapes, gradients, card orbs,
  accent bars, staggered page-load animations, eyebrow/greeting lines and filler subtitles.
- One solid deep-blue panel per screen (latest Meralco, balances, profile); everything else is
  flat white cards with hairline borders. Quick actions are a plain list. Balances summary
  merged into the panel. Rumi stays (explicit request).
- impeccable's launcher binary was not run (it downloads an executable); its reference guides
  were read directly instead.

## 2026-11-28: Light theme only; Rumi replaces Roomie

- One light theme ("Calm Daylight": white and near-white surfaces, dusty blue + teal accent).
  Dark mode removed (`userInterfaceStyle: 'light'`).
- Mascot is now **Rumi**: a soft teal bean with a cream face and a light-purple roof cap,
  built from layered SVG parts in `src/components/brand/rumi`. States: idle, waving, sleeping,
  happy. Animations: breathing, blinking, first-open wave, sleeping Z, wake-up stretch,
  tap squash-and-bounce, look-around. Static (blink only) with Reduce Motion; paused when the
  screen is hidden or the app is backgrounded. Playground at `/rumi-playground`.
- No new dependencies (react-native-svg and react-native-reanimated were already installed).
- Screens got soft drifting backdrops, gradient room/profile/balance cards, "This month" stat
  cards and month-grouped history.

## 2026-11-28: No overpayments; only the owner voids

- Settlements can't be more than what the sender currently owes the receiver (form blocks it,
  backend rejects it). Replaces the provisional "allow as credit".
- Only the room owner (creator/admin) can void expenses and payments. Replaces the provisional
  "creator or owner".

## 2026-11-28: Meralco prepaid/postpaid and "no split" turns

- Requested by the person: Add Meralco asks Prepaid or Postpaid. Prepaid loads can be split
  equally or recorded as **no split** (the payer's turn in a load rotation, so nobody owes
  anything). Postpaid bills are always split.
- Model: `Expense.meralcoBilling` (`prepaid` | `postpaid`, Meralco only) and
  `Expense.splitMode` (`equal` | `none`). `none` stores one share for the payer.
- This extends PRODUCT_PLAN §5.3 (which only described equal splits). Backend must validate
  the same rules.

## 2026-11-28: Mascot "Roomie"

- A small vector house with a face and a Meralco bolt, drawn with react-native-svg and animated
  with Reanimated (gentle bob, sway when waving, off with Reduce Motion). Works in Expo Go.
- Moods: happy, wave, calm, worried. Shown on sign-in, room choice, Home, empty and error states.
- The expo-mascot skill's Rive pipeline needs an image generator and a development build, so it
  can replace this later once the art direction is approved.

## 2026-11-28: Phosphor outline icons without backgrounds

- The tinted icon bubbles looked basic. Switched to one professional outline family
  (Phosphor, recommended by ui-ux-pro-max) drawn directly on surfaces.

## 2026-11-28: Calm Dusk theme with Nunito fonts

- Context: the first UI felt flat; the person asked for more life and a style calm on the eyes.
- Decision: warm cream / soft ink backgrounds, dusty-blue primary, one gradient hero card per
  screen, pastel category tints, Nunito + Nunito Sans, softer radii, gentle entrance motion.
- Details: [[Design system]].

## 2026-11-27: Build the frontend prototype on mock repositories

- Context: backend not chosen yet.
- Decision: Expo SDK 58, TypeScript strict, Expo Router, TanStack Query, RHF + Zod,
  in-memory mock backend behind repository contracts.
- Consequence: swapping in a real backend means implementing the contracts only.

## 2026-11-27: Home tab lives at `/home`

- Root `index.tsx` redirects by session state, so the Home tab file is `home.tsx` to avoid two
  routes for `/`. Deviation from the folder sketch in FRONTEND_ARCHITECTURE.md §4.

## 2026-11-27: Overpayment is allowed with a warning (provisional)

- PRODUCT_PLAN.md rule 9 says the app must warn; the product decision is still open.
- The prototype warns before saving and treats the extra as credit. See [[Open questions]].

## 2026-11-27: Voiding is allowed for the record's creator or the room owner (provisional)

- Matches the plan's recommendation for decision 2. Editing is not built yet.

## 2026-11-27: Expenses and payments both ask for a confirmation summary

- PRODUCT_PLAN.md §5.5 asks for a summary before saving an expense; the same sheet is used for
  settlements (§11 of the architecture doc).

## 2026-11-27: Repository void calls take the acting member

- `void(id, actorMemberId)` instead of `void(id)` so the record shows who voided it.

## 2026-11-27: Placeholder app identifiers

- `com.myroomie.app` for iOS and Android. Must be confirmed before the first store upload,
  because it cannot change afterwards.

## 2026-11-29: Keyboard handling uses react-native-keyboard-controller

- Android builds draw edge-to-edge, so React Native's KeyboardAvoidingView (no behavior on
  Android) left fields under the keyboard in the preview APK, while Expo Go looked fine.
- `Screen` now uses `KeyboardAwareScrollView` and a `KeyboardStickyView` footer, with
  `KeyboardProvider` in `AppProviders`. Same behaviour on iOS and Android. Needs a new native build.

## 2026-11-29: Android Back follows your history

- Bottom tabs use `backBehavior="history"`: Back returns to the tab you came from instead of
  always jumping to Home. Pushed screens (Members, Add expense, …) already popped correctly.
- `predictiveBackGestureEnabled` is off in `app.config.ts`. With it on, Back in the APK took a
  native route that Expo Go never uses and jumped to Home. Expo marks it experimental. Revisit
  once React Native supports it fully.

## 2026-11-29: Shorter subtitles; details live one tap away

- Rows keep only what helps you pick them: expense rows say who paid (plus a short date where
  the list isn't grouped by day); Members shows only the balance; Settings drops the member
  count, role line and email (the top card already shows them); payments show method, date
  and note.
- Activity's month panel shows category proportions without amounts. Tapping a category
  filters to it, and "Room spent" becomes that category's total.

## 2026-11-29: Only the payer or the receiver records a payment

- Anyone in the room can still see every balance, but balances between two other people are
  view-only. Record payment always includes you: a balance card locks the pair ("You paid
  Ana"); the Payments button asks "I paid" or "I got paid" and then the other person.
- Enforced in `create_settlement` (migration `20261129160000_settlements_recorded_by_involved`)
  and mirrored in `canRecordPayment` and the mock backend.
- Record payment on balance cards is a compact 36dp tonal pill (48dp touch area), the same size
  as Remind, following the impeccable Android guide and ui-ux-pro-max touch-target rules.

## 2026-11-29: Design skills live in the repo

- `.claude/skills/impeccable` and `.claude/skills/ui-ux-pro-max` (plus design, design-system,
  ui-styling and others) are real folders in the project, so every agent can read the same
  versions. Use them for every UI change.
