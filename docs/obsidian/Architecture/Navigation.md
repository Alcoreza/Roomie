---
tags: [architecture, navigation]
---

# Navigation

```
src/app/_layout.tsx      providers + Stack with Stack.Protected guards
  index                  redirect by session state
  (auth)                 sign-in, register              guard: no user
  (onboarding)           room-choice, create, join      guard: user, no room
  (room)                 guard: user + room
    (tabs)               NativeTabs: home, history, balances, settings
    expenses/meralco-new, expenses/new, expenses/[expenseId]
    settlements/new?from&to&amount
    members, invites
```

Guards are for UX only. The backend must authorise every request.
The Home tab is `home.tsx` (URL `/home`) so it doesn't clash with the root `/` redirect.
