import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { useColors } from '@/theme';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

/** One icon vocabulary for the app: SF Symbols on iOS, Material Symbols on Android and web. */
const ICONS = {
  bolt: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' },
  water: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' },
  internet: { ios: 'wifi', android: 'wifi', web: 'wifi' },
  groceries: { ios: 'basket.fill', android: 'shopping_basket', web: 'shopping_basket' },
  rent: { ios: 'house.fill', android: 'home', web: 'home' },
  other: { ios: 'square.grid.2x2.fill', android: 'category', web: 'category' },
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  history: { ios: 'list.bullet.rectangle', android: 'receipt_long', web: 'receipt_long' },
  balances: {
    ios: 'arrow.left.arrow.right.circle',
    android: 'swap_horiz',
    web: 'swap_horiz',
  },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  warning: {
    ios: 'exclamationmark.triangle.fill',
    android: 'warning',
    web: 'warning',
  },
  offline: { ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  payment: { ios: 'banknote', android: 'payments', web: 'payments' },
  members: { ios: 'person.2.fill', android: 'group', web: 'group' },
  invite: { ios: 'person.badge.plus', android: 'person_add', web: 'person_add' },
  signOut: {
    ios: 'rectangle.portrait.and.arrow.right',
    android: 'logout',
    web: 'logout',
  },
  copy: { ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  void: { ios: 'nosign', android: 'block', web: 'block' },
  swap: { ios: 'arrow.up.arrow.down', android: 'swap_vert', web: 'swap_vert' },
  room: { ios: 'building.2.fill', android: 'apartment', web: 'apartment' },
  key: { ios: 'number', android: 'tag', web: 'tag' },
  shield: { ios: 'lock.shield', android: 'shield_lock', web: 'shield_lock' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  arrowOut: { ios: 'arrow.up.right', android: 'north_east', web: 'north_east' },
  arrowIn: { ios: 'arrow.down.left', android: 'south_west', web: 'south_west' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  wrench: { ios: 'wrench.and.screwdriver', android: 'build', web: 'build' },
} satisfies Record<string, SymbolName>;

export type IconName = keyof typeof ICONS;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/** Decorative by default: pair with visible text or an accessibility label on the parent. */
export function Icon({ name, size = 20, color, style }: IconProps) {
  const colors = useColors();
  return (
    <SymbolView
      name={ICONS[name]}
      size={size}
      tintColor={color ?? colors.text}
      style={[{ width: size, height: size }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
