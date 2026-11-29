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
- The Meralco page, Home overview and Activity tab are derived on the device from the same
  expense, settlement and balance queries; they added no new tables, functions or requests.

## Real backend: Supabase

The database schema, row-level security and RPC functions are in `supabase/` (see
[[Backend (Supabase)]]). The Supabase implementation of the same contracts is in
`src/data/supabase`, returned from `src/data/index.ts` when `EXPO_PUBLIC_DATA_MODE=supabase`. Reads use table selects (RLS limits
rows); every write calls an RPC. See [[Decision log]].
