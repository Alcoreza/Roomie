import {
  ArrowClockwise,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowsDownUp,
  ArrowsLeftRight,
  Basket,
  Buildings,
  CalendarBlank,
  CaretRight,
  Check,
  CheckCircle,
  ClockCounterClockwise,
  Copy,
  Drop,
  GearSix,
  Hash,
  House,
  Info,
  Lightning,
  Money,
  Plus,
  Prohibit,
  ShieldCheck,
  SignOut,
  Sparkle,
  SquaresFour,
  UserPlus,
  Users,
  Warning,
  WifiHigh,
  WifiSlash,
  Wrench,
  X,
  type Icon as PhosphorIcon,
  type IconWeight,
} from 'phosphor-react-native';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useColors } from '@/theme';

/**
 * One professional outline icon family for the whole app: Phosphor (recommended by the
 * ui-ux-pro-max skill), drawn as vector SVG. Icons sit directly on the surface with no
 * background bubbles. Regular weight everywhere keeps one visual style per hierarchy level;
 * `emphasis` uses the bold weight for small inline marks only.
 */
const ICONS = {
  bolt: Lightning,
  water: Drop,
  internet: WifiHigh,
  groceries: Basket,
  rent: House,
  other: SquaresFour,
  home: House,
  history: ClockCounterClockwise,
  balances: ArrowsLeftRight,
  settings: GearSix,
  add: Plus,
  chevronRight: CaretRight,
  close: X,
  check: Check,
  checkCircle: CheckCircle,
  warning: Warning,
  offline: WifiSlash,
  calendar: CalendarBlank,
  payment: Money,
  members: Users,
  invite: UserPlus,
  signOut: SignOut,
  copy: Copy,
  refresh: ArrowClockwise,
  void: Prohibit,
  swap: ArrowsDownUp,
  room: Buildings,
  key: Hash,
  shield: ShieldCheck,
  info: Info,
  arrowOut: ArrowUpRight,
  arrowIn: ArrowDownLeft,
  sparkles: Sparkle,
  wrench: Wrench,
} satisfies Record<string, PhosphorIcon>;

export type IconName = keyof typeof ICONS;

/** Icon size tokens (pt). */
export const iconSize = { sm: 16, md: 20, lg: 24, xl: 28 } as const;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  weight?: IconWeight;
  style?: StyleProp<ViewStyle>;
}

/** Decorative by default: pair with visible text or an accessibility label on the parent. */
export function Icon({ name, size = iconSize.md, color, weight = 'regular', style }: IconProps) {
  const colors = useColors();
  const Glyph = ICONS[name];
  return (
    <View
      style={[{ width: size, height: size }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Glyph size={size} color={color ?? colors.text} weight={weight} />
    </View>
  );
}
