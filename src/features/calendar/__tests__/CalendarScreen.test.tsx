import { fireEvent, screen } from '@testing-library/react-native';

import { SEED_IDS } from '@/data/mock/seed';
import { getTestBackend, renderSignedIn } from '@/test/render';

import { CalendarScreen } from '../CalendarScreen';

jest.mock('@/data', () => jest.requireActual('@/test/testData').createTestDataModule());
jest.mock('expo-router', () => jest.requireActual('@/test/render').expoRouterMock());
// The native sheet becomes a plain view that shows its content only while presented.
jest.mock('@expo/ui', () => {
  const Host = ({ children }: any) => <>{children}</>;
  const RNHostView = ({ children }: any) => <>{children}</>;
  const BottomSheet = ({ isPresented, children }: any) => (isPresented ? <>{children}</> : null);
  return { Host, RNHostView, BottomSheet };
});

const roomId = SEED_IDS.rooms.narra;

describe('Calendar', () => {
  afterEach(() => getTestBackend().devTools.resetData());

  it('lists the month and narrows it with filters', async () => {
    await renderSignedIn(<CalendarScreen roomId={roomId} />);
    expect(await screen.findByTestId('calendar-list')).toBeTruthy();
    expect(screen.getAllByTestId(/^expense-row-/).length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByTestId('calendar-kind'));
    await fireEvent.press(screen.getByTestId('calendar-kind-option-payments'));
    expect(screen.queryAllByTestId(/^expense-row-/)).toHaveLength(0);
    // Categories only apply to expenses, so that dropdown is turned off for payments.
    expect(screen.getByTestId('calendar-category')).toBeDisabled();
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
