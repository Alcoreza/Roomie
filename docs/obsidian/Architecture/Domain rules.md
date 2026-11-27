---
tags: [architecture, domain]
---

# Domain rules

All pure and unit tested in `src/domain`.

- `splitExpenseEqually(total, memberIds, payer)`: integer division; leftover centavos go to the
  payer's share; rejects no participants, duplicates, payer not included, non-positive totals.
- `calculatePairwiseBalances(expenses, settlements)`: non-payer shares create debt to the payer,
  settlements reduce debt, voided records ignored, netting per pair only (no 3-way simplification).
- `formatPHP(centavos)`: the only place that builds peso strings.
- `parsePesoInput(text)`: string to centavos without floating point, max 2 decimals.
- Zod schemas in `src/domain/schemas.ts` mirror §13 of the architecture doc.
