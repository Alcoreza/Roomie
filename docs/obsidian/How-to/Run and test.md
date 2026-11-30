---
tags: [howto]
updated: 2026-11-30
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
  `npm run db:push -- --yes` (pushing to the live project needs their OK). Plain
  `npx supabase db push` targets a local Docker database; the script adds `--remote`. See [[Backend (Supabase)]].
- Reset demo data: Settings > Developer tools > Reset demo data (development builds only), or
  restart the app.
- Current counts (2026-11-29): 97 app tests, 37 database tests.
- APK: `npx eas-cli@latest build -p android --profile preview`. Keyboard, Android Back and push
  reminders only behave like the real app on an APK, not in Expo Go.
- Edge Functions: `npx supabase functions deploy send-reminder` / `delete-account` (live
  changes, the person's OK first).
- Teaser video: `node video/build.mjs` regenerates both cuts, then render with the HyperFrames
  CLI (`npm run render` in `video/`). Posters: sources and `render.js` in `posters/source`.
- Known: `prettier --check .` flags the generated `AGENTS.md`, so `npm run check` stops at the
  format step; `npx prettier --check src supabase docs` is clean.
