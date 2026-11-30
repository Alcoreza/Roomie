---
tags: [moc]
updated: 2026-11-30
---

# MyRoomie: Dorm Expenses Together

Private shared-expense app for 3–4 person dorm rooms. The main question it answers:
**who loaded Meralco last, how much, and who owes what?**

## Map of content

- Product: [[Product overview]]
- Architecture: [[Architecture overview]], [[Data layer]], [[Backend (Supabase)]], [[Domain rules]], [[Navigation]], [[Design system]]
- Decisions: [[Decision log]]
- Open questions: [[Open questions]]
- Progress: [[Progress log]], [[Roadmap]]
- How-to: [[Run and test]]

## Where things stand (2026-11-30)

- Supabase backend live (8 migrations, strict RLS, writes only through RPCs, abuse limits).
  Payment reminders and account deletion are live. The app runs on demo data or the live
  backend.
- Tabs: Home (room overview), Activity (list + calendar), Balances, Settings. Meralco has its
  own page. "Other" expenses carry a required description.
- Pre-launch audit done. Marketing posters and a teaser video are ready.
- Next: privacy policy and deletion pages, final app ID, production build, Play Console, closed
  testing (`RELEASE_CHECKLIST.md`). See [[Roadmap]] and today's note [[2026-11-30]].

## Source of truth

- `PRODUCT_PLAN.md` and `FRONTEND_ARCHITECTURE.md` (in `D:\Documents\Development\Plans\Roomie`).
- The code in this repository. When a note and the code disagree, the code wins and the note
  should be updated.
