---
tags: [decisions, open]
---

# Open questions

From PRODUCT_PLAN.md §15, plus questions from the build.

- [x] 1. Can a settlement exceed what is owed? **No, it is blocked** (answered 2026-11-28).
- [x] 2. Who can void? **Only the room owner (creator/admin)** (answered 2026-11-28). No editing yet.
- [ ] 3. Settlement confirmation by the receiver in MVP? Prototype: no, recorder is shown.
- [ ] 4. Invite validity. Prototype: codes last 24 hours, 6 uses.
- [ ] 5. Retention period after account deletion and room archival. (Deletion itself was
      decided 2026-11-30: rooms stay, the person shows as "Former roommate", ownership passes
      to the longest-standing member.)
- [ ] 6. Philippines-only and PHP-only at launch? Prototype: PHP only, currency field kept.
- [ ] 7. PRODUCT_PLAN rule 3 suggests the payer could be excluded from a split, but the
      architecture doc requires the payer to be included. Prototype follows the architecture doc.
- [ ] 8. Final app name and store identifiers (`com.myroomie.app` placeholder).
- [x] 9. Track the prepaid load rotation / remind whose turn is next? **No** (answered 2026-11-28).
- [x] 10. Postpaid bills: track billing month and due date? **No** (answered 2026-11-28).
- [ ] 11. Leaving a room / removing a member / transferring ownership: rules not decided. The
      schema has `left` and `removed` statuses but no functions for them yet.
- [ ] 12. Join-code rate limit: 8 failed lookups per 15 minutes per person (provisional).
- [x] 13. Should "Other" expenses say what they were for? **Yes, a required description of
      2–60 characters** (answered 2026-11-28, live in the database).
- [x] 14. Separate History and Calendar tabs? **No, one Activity tab with a List / Calendar
      switch** (answered 2026-11-28).
- [ ] 15. Hosted Auth: Confirm email is off for development. Turn it back on with custom SMTP
      before release.
