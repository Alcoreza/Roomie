import { act, fireEvent, screen } from '@testing-library/react-native';

import { SEED_IDS } from '@/data/mock/seed';
import { getTestBackend, renderSignedIn } from '@/test/render';

import { CalendarScreen } from '../CalendarScreen';

jest.mock('@/data', () => jest.requireActual('@/test/testData').createTestDataModule());
jest.mock('expo-router', () => jest.requireActual('@/test/render').expoRouterMock());
// The native menu picker is replaced by a plain view whose onValueChange the test can call.
jest.mock('@expo/ui', () => {
  const { View } = jest.requireActual('react-native');
  const Picker = ({ children, ...props }: any) => <View {...props}>{children}</View>;
  Picker.Item = function PickerItem() {
    return null;
  };
  const Host = ({ children }: any) => <>{children}</>;
  return { Host, Picker };
});

const roomId = SEED_IDS.rooms.narra;

describe('Calendar', () => {
  afterEach(() => getTestBackend().devTools.resetData());

  it('lists the month and narrows it with filters', async () => {
    await renderSignedIn(<CalendarScreen roomId={roomId} />);
    expect(await screen.findByTestId('calendar-list')).toBeTruthy();
    expect(screen.getAllByTestId(/^expense-row-/).length).toBeGreaterThan(0);

    await act(() => screen.getByTestId('calendar-kind-picker').props.onValueChange('payments'));
    expect(screen.queryAllByTestId(/^expense-row-/)).toHaveLength(0);
    // Categories only apply to expenses, so that dropdown is turned off for payments.
    expect(screen.getByTestId('calendar-category-picker').props.enabled).toBe(false);
  });

  it('moves between months', async () => {
    await renderSignedIn(<CalendarScreen roomId={roomId} />);
    const title = await screen.findByTestId('calendar-month-title');
    const before = String(title.props.children);
    await fireEvent.press(screen.getByTestId('calendar-prev'));
    expect(String(screen.getByTestId('calendar-month-title').props.children)).not.toBe(before);
    expect(screen.getByTestId('calendar-today')).toBeTruthy();
  });
});
