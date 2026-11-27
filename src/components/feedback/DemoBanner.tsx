import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { isDemoData } from '@/data';
import { radius, spacing, useColors } from '@/theme';

/** Makes it obvious that nothing entered here is real or saved to a server. */
export function DemoBanner({ message }: { message?: string }) {
  const colors = useColors();
  if (!isDemoData) return null;
  return (
    <View
      accessible
      accessibilityRole="text"
      style={[styles.banner, { backgroundColor: colors.surfaceMuted }]}>
      <Icon name="info" size={16} color={colors.textSecondary} />
      <AppText variant="footnote" tone="secondary" style={styles.text}>
        {message ??
          'Demo mode: everything uses sample data on this phone and resets when the app restarts.'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  text: { flex: 1 },
});
