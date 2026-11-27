---
tags: [architecture, data]
---

# Data layer

- Contracts: `src/data/contracts/index.ts` (Auth, Room, Expense, Settlement, Balance, Activity).
- Selection: `src/data/index.ts` picks the implementation from `EXPO_PUBLIC_DATA_MODE`.
- Mock backend: `src/data/mock/mockBackend.ts`
  - seeded demo room (4 roommates, 3 Meralco top-ups, other expenses, 1 voided, 1 partial payment)
  - 200–500 ms latency, copied results, IDs/timestamps generated inside
  - checks active membership on every room call (same message as not-found)
  - idempotency keys de-duplicate double submits
  - dev-only failure switch (offline / not found) and reset, in Settings > Developer tools
- Query keys: `src/features/queryKeys.ts`; ledger writes invalidate expenses, latest Meralco,
  balances and activity.

## When the real backend arrives

Implement the same contracts over HTTPS (or Supabase with row-level security), return them from
`src/data/index.ts` when `EXPO_PUBLIC_DATA_MODE=api`, and keep every check on the server.
See [[Decision log]].
