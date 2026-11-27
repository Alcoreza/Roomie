# MyRoomie — Dorm Expenses Together

A private shared-expense app for 3–4 person dorm rooms. It answers one question first:
**who loaded Meralco last, how much, and who owes what?**

This is the **frontend prototype**. It runs entirely on demo data inside the app. There is no
real backend, sign-in provider, file upload, notification service or payment gateway yet.

- Product rules: `PRODUCT_PLAN.md` · Implementation brief: `FRONTEND_ARCHITECTURE.md`
  (both in `D:\Documents\Development\Plans\Roomie`)
- Project notes for Obsidian: [`docs/obsidian`](docs/obsidian/Home.md)

## Requirements

- Node.js 20 or newer (built with Node 24) and npm
- The **Expo Go** app on an Android phone or iPhone (SDK 58)
- Phone and computer on the same Wi-Fi network

## Install

```powershell
npm install
```

Optional: copy `.env.example` to `.env.local`. The defaults already use demo data.

## Run in Expo Go

```powershell
npm start
```

Scan the QR code with Expo Go (Android) or the Camera app (iPhone). If the phone can't connect
over Wi-Fi, try `npx expo start --tunnel`.

Other targets:

```powershell
npm run android   # Android emulator
npm run ios       # iOS simulator (macOS only)
npm run web       # browser preview (layout differs from phones)
```

## Try the 7-step flow

1. On the sign-in screen tap a demo roommate (Alex is the room owner), or create an account.
   Any password works in demo mode and nothing is stored.
2. Open **Narra Hall · Room 304**, or create a room, or join with code `ACAC24`.
3. **Home** shows who added the latest Meralco load, the amount, the time, and how many
   roommates have settled.
4. Tap **Add Meralco**, choose **Prepaid** or **Postpaid**, enter an amount and watch the
   split preview. Prepaid loads can also be **No split** (the payer's turn). Review, then confirm.
5. **History** lists every expense (filters: All, Meralco, Utilities, Other). Tap one for details.
6. **Balances** shows who owes whom. Tap a balance to see what makes it up.
7. Tap **Record payment** on a balance, review, and confirm. The balance drops once.

## Reset demo data

- Restart the app (data lives in memory only), or
- in a development build: **Settings → Developer tools → Reset demo data**.

Developer tools can also simulate **Offline** and **Not found** responses to check loading,
error and retry states.

## Check the code

```powershell
npm run typecheck     # TypeScript strict, no emit
npm run lint          # ESLint (Expo config + architecture import rules)
npm run format:check  # Prettier
npm test              # Jest + React Native Testing Library
npm run check         # all of the above
```

## How it's built

| Concern           | Choice                                                                          |
| ----------------- | ------------------------------------------------------------------------------- |
| Framework         | Expo SDK 58, React Native 0.88, React 19, TypeScript strict                     |
| Navigation        | Expo Router (file routes in `src/app`, native tabs, protected route groups)     |
| Server-like state | TanStack Query (keys and invalidation in `src/features/queryKeys.ts`)           |
| Forms             | React Hook Form + Zod (`src/domain/schemas.ts`)                                 |
| Session           | Small React context (`src/providers/SessionProvider.tsx`)                       |
| Styling           | `StyleSheet` + tokens in `src/theme`, components in `src/components`            |
| Data              | Repository contracts in `src/data/contracts`, in-memory mock in `src/data/mock` |

```
src/
  app/          route files only (thin)
  features/     screens, feature components and hooks per area
  components/   ui/ (Button, Card, MoneyField…) and feedback/ (Empty, Error, Loading)
  domain/       models, money, splitExpenseEqually, calculatePairwiseBalances, schemas
  data/         contracts, mock backend, implementation selector
  providers/    query client, session, toast
  theme/        colors, spacing, typography
  config/env.ts validated public configuration
```

Rules the code follows:

- Money is always integer **centavos**; `formatPHP` is the only place that formats pesos.
- Screens never import mock fixtures, AsyncStorage or a backend SDK (ESLint blocks it).
- Splits and balances are pure functions in `src/domain`, with tests.
- Ledger records are never deleted in the UI; voiding is explicit and stays visible.
- Every create sends an idempotency key, and confirm buttons ignore double taps.
- Route guards are for UX only; the future backend must authorise every request.

## Data and privacy notes

- Only a display name and email are collected. No phone number, school or address.
- The app never asks for Meralco, bank, card or e-wallet logins, and never moves money.
- `EXPO_PUBLIC_*` values are readable by anyone who installs the app. Never put secrets there.
- Before public release: real managed auth with email verification, server-side authorisation
  (row-level security), rate limits, privacy policy and terms, account deletion and export.
  See `docs/obsidian/Progress/Roadmap.md`.

## Building an APK later

Use EAS Build (`npx eas-cli@latest build -p android --profile preview`) after adding an
`eas.json` with an internal `apk` profile. Confirm the app identifier first: `com.myroomie.app`
in `app.config.ts` is a placeholder and can't change after the first store upload.

## Manual device checklist (small screens)

- [ ] Small Android (about 360×640) and iPhone SE size: no clipped text or buttons
- [ ] Largest system font size: text wraps, nothing overlaps
- [ ] Keyboard never covers the focused field or the review button
- [ ] TalkBack / VoiceOver read amounts, owe/owed labels and button names
- [ ] Dark mode and light mode both readable
- [ ] Offline simulation shows a retry, and retry recovers
