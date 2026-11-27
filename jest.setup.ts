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
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Entrance animations are purely visual; render children directly in tests.
jest.mock('@/components/ui/Appear', () => ({
  Appear: ({ children }: { children: unknown }) => children,
}));

// The mascot is decorative vector art with Reanimated motion; render nothing in tests.
jest.mock('@/components/brand/Mascot', () => ({ Mascot: () => null }));
