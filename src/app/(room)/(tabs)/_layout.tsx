import { NativeTabs } from 'expo-router/native-tabs';

import { fonts, useColors } from '@/theme';

export default function RoomTabsLayout() {
  const colors = useColors();
  return (
    <NativeTabs
      // Android Back returns to the tab you came from, like the header arrow, instead of
      // always jumping to Home (the default "initialRoute").
      backBehavior="history"
      tintColor={colors.primary}
      backgroundColor={colors.surface}
      indicatorColor={colors.primarySoft}
      labelStyle={{
        default: { fontFamily: fonts.bodyMedium, color: colors.textMuted },
        selected: { fontFamily: fonts.bodyBold, color: colors.primary },
      }}>
      <NativeTabs.Trigger name="home">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="activity">
        <NativeTabs.Trigger.Icon sf="list.bullet.rectangle" md="receipt_long" />
        <NativeTabs.Trigger.Label>Activity</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="balances">
        <NativeTabs.Trigger.Icon sf="arrow.left.arrow.right.circle" md="swap_horiz" />
        <NativeTabs.Trigger.Label>Balances</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'gearshape', selected: 'gearshape.fill' }}
          md="settings"
        />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
