---
tags: [howto]
updated: 2026-11-29
---

# Run and test

See the repository `README.md` for exact commands. Short version:

```powershell
npm install
npm start            # then scan the QR code with Expo Go
npm run check        # typecheck, lint, Prettier, Jest, database tests
npm run test:db      # database security tests only (PGlite, no Docker)
```

- Demo data vs real backend: `EXPO_PUBLIC_DATA_MODE` in `.env.local` (`mock` or `supabase`).
- Database changes: `npm run db:new -- <name>`, test, then the person runs
  `npm run db:push -- --yes` (pushing to the live project needs their OK). See [[Backend (Supabase)]].
- Reset demo data: Settings > Developer tools > Reset demo data (development builds only), or
  restart the app.
- Current counts (2026-11-29): 96 app tests, 27 database tests.
- Known: `prettier --check .` flags the generated `AGENTS.md`, so `npm run check` stops at the
  format step; `npx prettier --check src supabase docs` is clean.
