import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Rumi, type RumiState } from '@/components/brand/rumi';
import { AppText, Card, Chip, Screen, SectionHeader } from '@/components/ui';
import { spacing } from '@/theme';

const STATES: { state: RumiState; title: string; note: string }[] = [
  { state: 'idle', title: 'Idle', note: 'Breathes, blinks, waves once, glances around.' },
  { state: 'waving', title: 'Waving', note: 'Greets with a wave every few seconds.' },
  { state: 'sleeping', title: 'Sleeping', note: 'Closed eyes and a floating “z”.' },
  { state: 'happy', title: 'Happy', note: 'Happy eyes, open smile and a small hop.' },
];

/**
 * Developer playground for Rumi. Open it from Settings → Developer tools → Mascot playground
 * (development builds), or at the /rumi-playground route.
 */
export function RumiPlaygroundScreen() {
  const [state, setState] = useState<RumiState>('idle');
  const [taps, setTaps] = useState(0);

  return (
    <Screen testID="rumi-playground">
      <AppText variant="body" tone="secondary">
        Try every state. Switching from Sleeping to another state plays the wake-up stretch. Tap
        Rumi for a squash-and-bounce. Turn on Reduce Motion in system settings to see the static
        version.
      </AppText>

      <Card>
        <View style={styles.stage}>
          <Rumi size={180} state={state} interactive onPress={() => setTaps((n) => n + 1)} />
        </View>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Rumi state">
          {STATES.map((s) => (
            <Chip
              key={s.state}
              label={s.title}
              selected={state === s.state}
              onPress={() => setState(s.state)}
              testID={`rumi-pick-${s.state}`}
            />
          ))}
        </View>
        <AppText variant="footnote" tone="muted" align="center" style={styles.taps}>
          {`Taps: ${taps}`}
        </AppText>
      </Card>

      <SectionHeader title="All states" />
      <View style={styles.grid}>
        {STATES.map((s) => (
          <Card key={s.state} style={styles.cell}>
            <View style={styles.cellStage}>
              <Rumi size={88} state={s.state} />
            </View>
            <AppText variant="headline" align="center">
              {s.title}
            </AppText>
            <AppText variant="footnote" tone="secondary" align="center">
              {s.note}
            </AppText>
          </Card>
        ))}
      </View>

      <SectionHeader title="Sizes" />
      <Card>
        <View style={styles.sizes}>
          {[32, 48, 72, 120].map((size) => (
            <Rumi key={size} size={size} />
          ))}
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', paddingVertical: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  taps: { marginTop: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { flexBasis: '47%', flexGrow: 1, gap: spacing.xxs },
  cellStage: { alignItems: 'center', marginBottom: spacing.xs },
  sizes: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' },
});
