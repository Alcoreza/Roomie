---
tags: [architecture, navigation]
updated: 2026-11-29
---

# Navigation

```
src/app/_layout.tsx      providers + Stack with Stack.Protected guards
  index                  redirect by session state
  (auth)                 sign-in, register              guard: no user
  (onboarding)           room-choice, create, join      guard: user, no room
  (room)                 guard: user + room
    (tabs)               NativeTabs: home, activity, balances, settings
    meralco              Meralco page (latest load, stats, every load, Add Meralco)
    expenses/meralco-new, expenses/new, expenses/[expenseId]
    settlements/new?from&to&amount
    members, invites
```

- **Home**: room overview panel (what you owe or are owed, room spend and your share this
  month; taps to Balances), a Meralco row that opens `/meralco`, quick actions, recent activity.
- **Activity** (since 2026-11-28, replaces the separate History and Calendar tabs): List /
  Calendar switch, shared Show / Category / Person filters, a month panel with month navigation,
  and "Add expense" at the top.
- **Balances**: your balances first, then "Others in the room" (view-only: no Record payment).
- **Settings** is unchanged.

**Android Back** (2026-11-29): the tabs use `backBehavior="history"`, so Back returns to the
tab you came from; pushed screens pop back to where they were opened. Predictive Back is off in
`app.config.ts` because it routed Back natively in the APK and skipped this history.

Guards are for UX only. The backend must authorise every request.
The Home tab is `home.tsx` (URL `/home`) so it doesn't clash with the root `/` redirect.
On web the native tabs render as a top tab bar; phones use the platform tab bar.
