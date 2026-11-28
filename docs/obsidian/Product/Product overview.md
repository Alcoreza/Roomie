---
tags: [product]
---

# Product overview

See `PRODUCT_PLAN.md` for the full plan. Key principles:

1. The ledger is the source of truth; Meralco entries are never replaced.
2. Home opens on where you stand in the room; the latest Meralco load is one tap away.
3. Every calculation is explainable (split preview, balance breakdown).
4. Small and private by default; only room members see room data.
5. Record money, never hold or move money.
6. Start narrow: expenses and settlements first.

## MVP flow (demo data or the live Supabase backend)

1. Sign in (demo roommate, or a real account in Supabase mode).
2. Create a room or join with a code.
3. Home: see what you owe or are owed and this month's room spending.
4. Meralco page: see the latest load and how often the room tops up; add a load and preview
   the equal split (prepaid loads can be "No split").
5. Add other expenses; "Other" needs a short description of what it was for.
6. Activity: every expense and payment by month, as a list or a calendar, with filters.
7. Balances: see who owes whom and why, and record an offline payment.

Related: [[Architecture overview]], [[Open questions]].
