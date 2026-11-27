---
tags: [decisions]
---

# Decision log

Use one entry per decision. Newest at the top. Template: [[ADR template]].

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
