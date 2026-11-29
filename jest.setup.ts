jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual<{
    randomUUID: () => string;
    randomBytes: (n: number) => Uint8Array;
  }>('crypto');
  return {
    randomUUID: () => nodeCrypto.randomUUID(),
    getRandomBytes: (n: number) => new Uint8Array(nodeCrypto.randomBytes(n)),
  };
});

jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const Picker = (props: { testID?: string }) => {
    const { createElement } = jest.requireActual<typeof import('react')>('react');
    return createElement(View, { testID: props.testID });
  };
  return { __esModule: true, default: Picker, DateTimePickerAndroid: { open: jest.fn() } };
});

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-keyboard-controller', () =>
  jest.requireActual<object>('react-native-keyboard-controller/jest'),
);
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Reanimated: a tiny local mock (see src/test/reanimatedMock.ts for why).
jest.mock(
  'react-native-reanimated',
  () => jest.requireActual<{ reanimatedMock: object }>('./src/test/reanimatedMock').reanimatedMock,
);

// Push notifications: no native module in Jest. Nothing is granted, so nothing registers.
jest.mock(
  'expo-notifications',
  () => ({
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => ({
      granted: false,
      status: 'undetermined',
      canAskAgain: true,
    })),
    requestPermissionsAsync: jest.fn(async () => ({
      granted: false,
      status: 'denied',
      canAskAgain: false,
    })),
    getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[test]', type: 'expo' })),
    getLastNotificationResponseAsync: jest.fn(async () => null),
    clearLastNotificationResponseAsync: jest.fn(async () => undefined),
    addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
    addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
    AndroidImportance: { HIGH: 4 },
    IosAuthorizationStatus: { PROVISIONAL: 3 },
    DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  }),
  { virtual: true },
);
