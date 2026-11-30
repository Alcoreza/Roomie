---
tags: [architecture, design]
updated: 2026-11-29
---

# Design system

Theme name: **Calm Daylight**, light only (product decision 2026-11-28). Goal: calm on the eyes,
friendly, trustworthy, with colour that carries meaning rather than decoration.
Built and revised with the impeccable, ui-ux-pro-max, expo-ui, expo-animation and Expo skills.
Since 2026-11-30 `.claude/skills` also has Open Design's animate, review-animations,
emil-design-eng, motion-design, mockup-device-3d, poster-hero, magazine-poster,
frame-logo-outro and video-hyperframes, plus HeyGen's hyperframes, hyperframes-cli and
hyperframes-registry (for the teaser video). Use the installed skills for every revision.
The person's taste: no decorative gradients, blobs or patterns, no outlined "sloppy" controls,
no filler subtitles or counts next to headings, text never truncated or wrapped inside a control.

## Colors (`src/theme/colors.ts`)

- Background `#F6F7F9`, white cards with a faint shadow, soft charcoal text `#23272F`,
  dusty-blue primary `#4C6EA8`, teal accent `#2C6E6A` (payments).
- **One solid accent panel per screen** (`HeroCard`, `#2E4A7A`, white text, tinted secondary
  text `onHeroMuted`). No gradients.
- Money meaning: green only for money owed to you, amber-orange for money you owe, muted red for
  destructive actions. Always paired with text.
- Category tints (bg/fg pairs) for Meralco, water, internet, groceries, rent, other. The pastel
  `bg` tints also colour the category breakdown bar on the dark panel.
- `heat`: three primary-blue tints for calendar days by spend (day numbers stay 7:1+).

## Type (`src/theme/typography.ts`)

- **Nunito** (headings) + **Nunito Sans** (body), via `@expo-google-fonts/*` (works in Expo Go).
- Ramp: display 32/40, title 26/34, title2 20/28, headline 17/24, body 16/24, callout 15/22,
  subhead 14/20, footnote 13/19, caption 12/16, amount 36/44 (tabular digits).

## Motion (`src/components/ui/motion.ts`)

Rules from the expo-animation skill: Reanimated on the UI thread, strong ease-out for entering,
ease-in-out for moving, nothing over 250ms, every animation follows the system reduce-motion
setting (scale and slide become fades or nothing).

- Press feedback: `PressableScale`, 3% scale in 120ms (buttons, filter buttons, panel arrows).
  Full-width list rows highlight instead of scaling.
- `SegmentedControl`: a white pill glides between segments (measured once, transform + width).
- `SelectField`: chevron turns while open, a new value fades in, fill eases to light blue when a
  filter is on; the options sheet is the native @expo/ui `BottomSheet`.
- Activity: months slide in from the side navigated to; list groups fade in and out and the rest
  reflow (`LinearTransition`); calendar days ease colour and scale.
- iOS haptic ticks on selection; Android uses ripples. Haptics are never the only feedback.

## Components

`src/components/ui`: AppText, Button (pill), IconButton, PressableScale, TextField, MoneyField,
Card (unpadded cards clip their rows so corners stay round), HeroCard, SegmentedControl,
SelectField (+ SelectOption), Chip, ChoiceCards, ListRow, SectionHeader, Avatar, MemberPicker,
CategoryBadge / CategoryIcon, BalanceCard, StatusPill, DateTimeField, ConfirmDialog, Screen,
`motion` tokens. `src/components/feedback`: EmptyState, ErrorState, LoadingSkeleton, DemoBanner.

Buttons: `Button` sizes `sm` (36dp pill, caption text, 48dp touch area via hit slop), `md`
and `lg`; variants `primary`, `secondary`, `tonal` (light blue fill, Material filled tonal),
`ghost`, `destructive`. In-card actions such as Record payment and Remind are compact tonal pills
so the amount stays the loudest thing on the card.

Keyboard: `Screen` uses react-native-keyboard-controller (`KeyboardAwareScrollView` + a
`KeyboardStickyView` footer, `KeyboardProvider` in `AppProviders`). Don't use React Native's
`KeyboardAvoidingView`; put every form on `Screen`.

Subtitles: only what helps someone pick the row. Anything shown on the next screen stays there.

Filters are dropdowns, not rows of pills: a flat filled button with a small label and the value
on one line, opening a sheet. Use short option labels (`CATEGORY_SHORT_LABELS`, first names).

Icons: native system icons (SF Symbols on iOS, Material Symbols on Android/web) via
`expo-symbols`, matching the tab bar, with no background bubbles. No emoji icons.

## Mascot: Rumi

`src/components/brand/rumi`: `Rumi` component, `useRumiMotion` hook, `motionPlan` (pure,
tested), `tokens`. Use `<Rumi size={96} state="waving" interactive />`. Demo: Settings →
Developer tools → Mascot playground.
