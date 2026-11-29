---
tags: [architecture, domain]
updated: 2026-11-29
---

# Domain rules

All pure and unit tested in `src/domain`.

- `splitExpenseEqually(total, memberIds, payer)`: integer division; leftover centavos go to the
  payer's share; rejects no participants, duplicates, payer not included, non-positive totals.
- `calculatePairwiseBalances(expenses, settlements)`: non-payer shares create debt to the payer,
  settlements reduce debt, voided records ignored, netting per pair only (no 3-way simplification).
- `formatPHP(centavos)`: the only place that builds peso strings.
- `parsePesoInput(text)`: string to centavos without floating point, max 2 decimals.
- Zod schemas in `src/domain/schemas.ts` mirror §13 of the architecture doc. "Other" expenses
  need a description (2–60 characters); every other category drops it.
- `insights.ts`: `summarizeMonth` (room total, Meralco, your share), `summarizeMeralco` (loads,
  this month's spend, usual days between loads), `summarizeCategories` (month spend by category).
- `calendar.ts`: `buildCalendarEntries` merges expenses and payments and applies the Activity
  filters (record type, category, person who paid, received or has a share), `summarizeByDay`,
  `entriesInMonth`, `monthGrid` (Sunday-first weeks). Voided money never counts in totals.
- `labels.ts`: `expenseTitle` (an "Other" expense shows its description), `CATEGORY_SHORT_LABELS`
  for tight controls.
- `permissions.ts` (UI hints; the database enforces the same rules): `canVoidRecord` (room owner
  only), `canManageInvites` (owner), `canRecordPayment` (only the payer or the receiver).
