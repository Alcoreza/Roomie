---
tags: [architecture]
---

# Architecture overview

Expo (SDK 58) + React Native + TypeScript strict + Expo Router.

```
Routes (src/app)          thin: read params, render a feature screen
  -> Features (src/features)  screens, hooks, TanStack Query
    -> Repository contracts (src/data/contracts)
      -> Mock repositories now (src/data/mock), HTTP/Supabase later
```

- Server-like state: TanStack Query. Forms: React Hook Form + Zod. Session: a small React context.
- Styling: `StyleSheet` + tokens in `src/theme`. See [[Design system]].
- Money is always integer centavos. See [[Domain rules]].
- Screens never import mock fixtures, AsyncStorage or a backend SDK; ESLint enforces this.

Details: [[Data layer]], [[Navigation]].
