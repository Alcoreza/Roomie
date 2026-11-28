import { Pressable, StyleSheet, View } from 'react-native';

import { radius, spacing, touchTarget, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Icon } from './Icon';

export interface PickerMember {
  id: string;
  displayName: string;
  /** Extra text, e.g. "You" or a share amount. */
  detail?: string;
}

interface BaseProps {
  label: string;
  members: PickerMember[];
  error?: string;
  testID?: string;
  /** Members that can't be chosen, e.g. the sender when picking a receiver. */
  disabledIds?: string[];
}

type SingleProps = BaseProps & {
  mode: 'single';
  value: string;
  onChange: (id: string) => void;
};

type MultiProps = BaseProps & {
  mode: 'multiple';
  value: string[];
  onChange: (ids: string[]) => void;
};

export type MemberPickerProps = SingleProps | MultiProps;

/** Pick one roommate (payer) or several (split participants). Rows are full-width touch targets. */
export function MemberPicker(props: MemberPickerProps) {
  const colors = useColors();
  const { label, members, error, testID, disabledIds = [] } = props;
  const isSelected = (id: string) =>
    props.mode === 'single' ? props.value === id : props.value.includes(id);

  const toggle = (id: string) => {
    if (props.mode === 'single') {
      props.onChange(id);
    } else {
      const next = props.value.includes(id)
        ? props.value.filter((x) => x !== id)
        : // Keep the room's member order so previews stay stable.
          members.map((m) => m.id).filter((x) => x === id || props.value.includes(x));
      props.onChange(next);
    }
  };

  return (
    <View
      style={styles.container}
      accessibilityRole={props.mode === 'single' ? 'radiogroup' : undefined}
      accessibilityLabel={label}>
      <AppText variant="subhead" tone="secondary">
        {label}
      </AppText>
      <View style={[styles.list, { borderColor: error ? colors.danger : colors.border }]}>
        {members.map((member, index) => {
          const selected = isSelected(member.id);
          const disabled = disabledIds.includes(member.id);
          return (
            <Pressable
              android_ripple={{ color: 'rgba(35,39,47,0.08)' }}
              key={member.id}
              testID={testID ? `${testID}-${index}` : undefined}
              accessibilityRole={props.mode === 'single' ? 'radio' : 'checkbox'}
              accessibilityLabel={[member.displayName, member.detail].filter(Boolean).join(', ')}
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              onPress={() => toggle(member.id)}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: selected ? colors.primarySoft : colors.surface },
                index > 0
                  ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }
                  : null,
                pressed ? { opacity: 0.8 } : null,
                disabled ? { opacity: 0.4 } : null,
              ]}>
              <Avatar name={member.displayName} seed={member.id} size={32} />
              <View style={styles.text}>
                <AppText variant="body" numberOfLines={1}>
                  {member.displayName}
                </AppText>
                {member.detail ? (
                  <AppText variant="footnote" tone="muted" numeric>
                    {member.detail}
                  </AppText>
                ) : null}
              </View>
              <View
                style={[
                  props.mode === 'single' ? styles.radio : styles.checkbox,
                  {
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected ? colors.primary : 'transparent',
                  },
                ]}>
                {selected ? <Icon name="check" size={14} color={colors.onPrimary} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <AppText variant="footnote" tone="danger" accessibilityLiveRegion="polite">
          {`⚠︎ ${error}`}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xxs + 2 },
  list: { borderWidth: 1, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' },
  row: {
    minHeight: touchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  text: { flex: 1 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
