---
tags: [decisions, open]
---

# Open questions

From PRODUCT_PLAN.md §15, plus questions from the build.

- [ ] 1. Can a settlement exceed what is owed (credit) or should it be blocked?
      Prototype: allowed with a warning.
- [ ] 2. Who can edit or void an expense? Prototype: creator or owner can void; no editing yet.
- [ ] 3. Settlement confirmation by the receiver in MVP? Prototype: no, recorder is shown.
- [ ] 4. Invite validity. Prototype: codes last 24 hours, 6 uses.
- [ ] 5. Retention period after account deletion and room archival.
- [ ] 6. Philippines-only and PHP-only at launch? Prototype: PHP only, currency field kept.
- [ ] 7. PRODUCT_PLAN rule 3 suggests the payer could be excluded from a split, but the
      architecture doc requires the payer to be included. Prototype follows the architecture doc.
- [ ] 8. Final app name and store identifiers (`com.myroomie.app` placeholder).
- [x] 9. Track the prepaid load rotation / remind whose turn is next? **No** (answered 2026-11-28).
- [x] 10. Postpaid bills: track billing month and due date? **No** (answered 2026-11-28).
