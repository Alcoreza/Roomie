# MyRoomie — Dorm Expenses Together

A private shared-expense app for 3–4 person dorm rooms. It answers one question first:
**who loaded Meralco last, how much, and who owes what?**

The app runs on built-in demo data by default, or on the live **Supabase** backend (email and
password sign-in, strict row-level security) when `.env.local` sets
`EXPO_PUBLIC_DATA_MODE=supabase`. See [`BACKEND.md`](BACKEND.md). Push is used only for
manual payment reminders. There is no file upload or payment gateway.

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

Optional: copy `.env.example` to `.env.local`. The defaults use demo data; set the Supabase
URL and publishable key there to use the real backend (never a secret key).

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
3. **Home** shows what you owe or are owed and to whom, plus this month's room spending.
   Tap **Meralco** to see the latest load, how often the room tops up and every load.
4. On the Meralco page tap **Add Meralco**, choose **Prepaid** or **Postpaid**, enter an amount
   and watch the split preview. Prepaid loads can also be **No split** (the payer's turn).
   Other expenses use **Add expense**; "Other" asks what it was for.
5. **Activity** shows every expense and payment by month, as a **List** or a **Calendar**, with
   Show / Category / Person filters. Tap an expense for details.
6. **Balances** shows who owes whom. Tap a balance to see what makes it up. Balances between
   two other roommates are view-only.
7. Tap **Record payment** on one of your balances, review, and confirm. The balance drops once.
   Only the person who paid or who got paid can record a payment.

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
npm run test:db       # database security tests (PGlite, no Docker)
npm run check         # all of the above
```

## How it's built

| Concern           | Choice                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------ |
| Framework         | Expo SDK 58, React Native 0.88, React 19, TypeScript strict                                            |
| Navigation        | Expo Router (file routes in `src/app`, native tabs, protected route groups)                            |
| Server-like state | TanStack Query (keys and invalidation in `src/features/queryKeys.ts`)                                  |
| Forms             | React Hook Form + Zod (`src/domain/schemas.ts`)                                                        |
| Session           | Small React context (`src/providers/SessionProvider.tsx`)                                              |
| Styling           | `StyleSheet` + tokens in `src/theme`, components in `src/components`                                   |
| Data              | Repository contracts in `src/data/contracts`; mock in `src/data/mock`, Supabase in `src/data/supabase` |
| Motion            | Reanimated 4 (tokens in `src/components/ui/motion.ts`), native sheets from `@expo/ui`                  |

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
- Route guards are for UX only; the database (RLS + RPC functions) authorises every request.

## Data and privacy notes

- Only a display name and email are collected. No phone number, school or address.
- The app never asks for Meralco, bank, card or e-wallet logins, and never moves money.
- `EXPO_PUBLIC_*` values are readable by anyone who installs the app. Never put secrets there.
- Done: Supabase Auth, row-level security, server-side rules, a join-code rate limit, abuse
  limits on rooms, members, expenses and payments (pre-launch audit, 2026-11-30), and account
  deletion (**Settings > Delete account**: rooms and records stay, the person shows as
  "Former roommate", ownership passes to the earliest-joined member).
- Release builds refuse to start without `EXPO_PUBLIC_DATA_MODE`, block unused Android
  permissions and turn off Android cloud backup.
- Before the store: privacy policy and account deletion web pages, final app ID. Before
  promoting publicly: custom SMTP with Confirm email back on. Full list in
  [`RELEASE_CHECKLIST.md`](RELEASE_CHECKLIST.md).

## Building an APK

`npx eas-cli@latest build -p android --profile preview` builds an installable APK (profile in
`eas.json`). Install it over the previous one; no need to sign out or uninstall.
`google-services.json` is git-ignored: EAS builds get it from the `GOOGLE_SERVICES_JSON` file
variable. Expo Go is fine for screens and logic, but test native behaviour (keyboard, Android
Back, push reminders) on the APK. Confirm the app identifier before the first store upload:
`com.myroomie.app` in `app.config.ts` is a placeholder and can't change afterwards.

## Marketing assets

- `posters/`: five posters (Home, Add expense, Meralco, Split, Balances), each in feed
  (1080×1350) and story (1080×1920) sizes. Sources (HTML template, screenshots, fonts,
  `render.js`) are in `posters/source`.
- `video/`: a 55-second teaser built with HyperFrames, vertical (1080×1920) and landscape
  (1920×1080). Edit the copy and timing in `video/build.mjs`, then rebuild with
  `node video/build.mjs` and render with the HyperFrames CLI (`npm run render` inside `video/`).
  Finished files are in `video/renders`. Music: "Sunny Acoustic Pop" from Pixabay, used under
  the Pixabay Content License.

## Manual device checklist (small screens)

- [ ] Small Android (about 360×640) and iPhone SE size: no clipped text or buttons
- [ ] Largest system font size: text wraps, nothing overlaps
- [ ] Keyboard never covers the focused field or the review button (check on the APK)
- [ ] Android Back returns to the previous tab or screen, never straight to Home
- [ ] TalkBack / VoiceOver read amounts, owe/owed labels and button names
- [ ] Light theme readable in bright light (the app is light only)
- [ ] Filter sheets, the List / Calendar switch and month changes feel smooth; turn on Reduce
      Motion and check they become simple fades
- [ ] Offline simulation shows a retry, and retry recovers
