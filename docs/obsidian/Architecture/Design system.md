---
tags: [architecture, design]
updated: 2026-11-28
---

# Design system

Theme name: **Calm Daylight** (light only since 2026-11-28; previously Calm Dusk with dark mode). Goal: calm on the eyes, friendly, trustworthy.
Chosen with the ui-ux-pro-max and expo-design-system skills.

## Colors (`src/theme/colors.ts`)

- Light: warm cream background `#F6F4EF`, white cards with soft warm shadows, soft charcoal
  text `#23272F` (never pure black), dusty-blue primary `#4C6EA8`.
- Dark: soft ink background `#14171D` (not pure black), muted surfaces, lighter blue primary.
- Hero gradient (one per screen): blue `#46679F` to teal `#3F7A8C`, white text.
- Money meaning: green only for money owed to you, warm amber-orange for money you owe,
  muted red for destructive actions. Always paired with text labels.
- Category tints: Meralco amber, water blue, internet lavender, groceries sage, rent rose,
  other stone. Each pair passes 4.5:1 contrast in light and dark.

## Type (`src/theme/typography.ts`)

- Pairing "Soft Rounded": **Nunito** (headings, 700/800) + **Nunito Sans** (body 400/600/700),
  loaded with `@expo-google-fonts/*` (works in Expo Go).
- Ramp: display 32/40, title 26/34, title2 20/28, headline 17/24, body 16/24, callout 15/22,
  subhead 14/20, footnote 13/19, caption 12/16, amount 36/44 (tabular digits).
- Text scales with the phone's font size setting.

## Shape and motion

- Radius: 10 / 14 / 20 / 28, pill buttons. Screen padding 20.
- Entrance: short fade + rise per section (`Appear`), staggered, honours Reduce Motion.
- Press feedback: slight scale and opacity; haptic tick on buttons and tiles.

## Components

`src/components/ui`: AppText, Button (pill), IconButton, TextField, MoneyField, Card,
HeroCard (gradient), ActionTile (quick actions), Avatar, MemberPicker, CategoryBadge/Icon,
BalanceCard, Chip, ListRow, DateTimeField, ConfirmDialog, StatusPill, Screen, Appear.
`src/components/feedback`: EmptyState, ErrorState, LoadingSkeleton, DemoBanner.

Icons: **Phosphor** outline icons (`phosphor-react-native`, SVG), regular weight, no background
bubbles; category icons use the category colour. Size tokens 16/20/24/28. The bottom tab bar
keeps the native system icons (SF Symbols / Material). No emoji icons.

## Mascot: Rumi

`src/components/brand/rumi`: `Rumi` component, `useRumiMotion` hook, `motionPlan` (pure,
tested), `tokens`. Use `<Rumi size={96} state="waving" interactive />`. Demo: Settings →
Developer tools → Mascot playground.
