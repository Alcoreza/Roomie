---
tags: [progress, roadmap]
---

# Roadmap

## Before a closed beta

- [ ] Test on small Android and iPhone screens in Expo Go (checklist in README).
- [ ] Answer [[Open questions]].
- [x] Choose a managed auth + database with row-level security: Supabase (schema done).
- [x] Apply the schema to the hosted project.
- [ ] Set the hosted auth settings (see [[Backend (Supabase)]]).
- [x] Implement the repository contracts on Supabase (`src/data/supabase`).
- [ ] Test a real account end to end in Expo Go (sign up, confirm email, room, expense, payment).
- [x] Home overview, Meralco page, Activity tab (list + calendar + filters), smoother motion.
- [ ] Feel-check the animations and the filter sheets on a real Android phone and iPhone.
- [ ] Custom SMTP, then turn Confirm email back on in hosted Auth.
- [x] Server-side rules, join-code rate limit. Email verification is a hosted auth setting.
- [ ] Privacy policy, terms, account deletion and room export.
- [ ] App icon and splash artwork for MyRoomie.
- [ ] EAS build profile for an internal APK.

## Phase 2

- Custom exact-amount split, receipts in private storage, reminders, recurring templates,
  pending settlements, CSV/PDF export, richer filters.
