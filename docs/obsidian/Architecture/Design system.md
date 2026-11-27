---
tags: [architecture, design]
---

# Design system

- Tokens: `src/theme` (colors light/dark, 8-pt spacing, radius, typography ramp, shadows, motion).
- One primary (blue). Green only for money owed to you; warm orange for money you owe;
  red for destructive actions and errors. Meaning is always also in text.
- All text/background pairs checked at 4.5:1 or better.
- Touch targets at least 48 dp. Text scales with system font size (no caps on scaling).
- Components: `src/components/ui` (AppText, Button, IconButton, TextField, MoneyField, Card,
  Avatar, MemberPicker, CategoryBadge, BalanceCard, Chip, ListRow, DateTimeField, ConfirmDialog,
  Screen) and `src/components/feedback` (EmptyState, ErrorState, LoadingSkeleton, DemoBanner).
- Icons: SF Symbols on iOS, Material Symbols on Android/web via `expo-symbols`. No emoji icons.
