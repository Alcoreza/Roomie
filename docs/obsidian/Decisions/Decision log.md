---
tags: [decisions]
---

# Decision log

Use one entry per decision. Newest at the top. Template: [[ADR template]].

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
