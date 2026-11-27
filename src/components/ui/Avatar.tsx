import { StyleSheet, View } from 'react-native';

import { fonts, radius, useColors, useIsDark } from '@/theme';

import { AppText } from './AppText';

// Fixed, accessible pairs so each roommate keeps a recognisable colour.
const LIGHT_PAIRS = [
  ['#DCE4FF', '#1F3A99'],
  ['#FFE3D3', '#8A3A0B'],
  ['#D9F2E4', '#165E3D'],
  ['#F3DDF7', '#6B2A7A'],
  ['#FFF0C2', '#6E5200'],
  ['#D6EEF5', '#0F5A6E'],
] as const;
const DARK_PAIRS = [
  ['#24305C', '#C9D4FF'],
  ['#4A2A17', '#FFD2B5'],
  ['#173D2A', '#B8EBCF'],
  ['#3E2346', '#EBC6F4'],
  ['#433712', '#FFE6A0'],
  ['#163C47', '#BDE7F3'],
] as const;

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '?';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

export interface AvatarProps {
  name: string;
  /** Stable key for the colour, usually the member ID. */
  seed?: string;
  size?: number;
  ringColor?: string;
}

export function Avatar({ name, seed, size = 40, ringColor }: AvatarProps) {
  const isDark = useIsDark();
  const pairs = isDark ? DARK_PAIRS : LIGHT_PAIRS;
  const [bg, fg] = pairs[hash(seed ?? name) % pairs.length]!;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.avatar,
        { width: size, height: size, backgroundColor: bg },
        ringColor ? { borderWidth: 2, borderColor: ringColor } : null,
      ]}>
      <AppText
        variant={size >= 48 ? 'headline' : 'footnote'}
        style={{ color: fg, fontFamily: fonts.headingBold }}
        allowFontScaling={false}>
        {initials(name)}
      </AppText>
    </View>
  );
}

export function AvatarStack({
  people,
  max = 4,
  size = 32,
}: {
  people: { id: string; name: string }[];
  max?: number;
  size?: number;
}) {
  const colors = useColors();
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <View
      style={styles.stack}
      accessible
      accessibilityLabel={`${people.length} ${people.length === 1 ? 'member' : 'members'}: ${people
        .map((p) => p.name)
        .join(', ')}`}>
      {shown.map((p, index) => (
        <View key={p.id} style={index > 0 ? { marginLeft: -size / 4 } : null}>
          <Avatar name={p.name} seed={p.id} size={size} ringColor={colors.surface} />
        </View>
      ))}
      {extra > 0 ? (
        <View
          style={[
            styles.avatar,
            {
              width: size,
              height: size,
              marginLeft: -size / 4,
              backgroundColor: colors.surfaceMuted,
              borderWidth: 2,
              borderColor: colors.surface,
            },
          ]}>
          <AppText variant="caption" tone="secondary">{`+${extra}`}</AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  stack: { flexDirection: 'row', alignItems: 'center' },
});
