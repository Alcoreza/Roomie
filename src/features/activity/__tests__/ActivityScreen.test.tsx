import { fireEvent, screen } from '@testing-library/react-native';

import { SEED_IDS } from '@/data/mock/seed';
import { getTestBackend, renderSignedIn } from '@/test/render';

import { ActivityScreen } from '../ActivityScreen';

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

describe('Activity', () => {
  afterEach(() => getTestBackend().devTools.resetData());

  it('lists the month and narrows it with the dropdown filters', async () => {
    await renderSignedIn(<ActivityScreen roomId={roomId} />);
    expect(await screen.findByTestId('activity-list')).toBeTruthy();
    expect(screen.getAllByTestId(/^expense-row-/).length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByTestId('activity-kind'));
    await fireEvent.press(screen.getByTestId('activity-kind-option-payments'));
    expect(screen.queryAllByTestId(/^expense-row-/)).toHaveLength(0);
    // Categories only apply to expenses, so that dropdown is turned off for payments.
    expect(screen.getByTestId('activity-category')).toBeDisabled();
  });

  it('switches to the calendar and picks a day', async () => {
    await renderSignedIn(<ActivityScreen roomId={roomId} />);
    await screen.findByTestId('activity-list');
    expect(screen.queryByTestId('activity-calendar')).toBeNull();

    await fireEvent.press(screen.getByTestId('activity-view-calendar'));
    expect(screen.getByTestId('activity-calendar')).toBeTruthy();
    const day = screen.getAllByTestId(/^activity-day-/)[0]!;
    await fireEvent.press(day);
    expect(String(screen.getByTestId('activity-list-title').props.children)).not.toMatch(/^All of/);
  });

  it('moves between months from the summary panel', async () => {
    await renderSignedIn(<ActivityScreen roomId={roomId} />);
    const title = await screen.findByTestId('activity-month-title');
    const before = String(title.props.children);
    await fireEvent.press(screen.getByTestId('activity-prev'));
    expect(String(screen.getByTestId('activity-month-title').props.children)).not.toBe(before);
    expect(screen.getByTestId('activity-today')).toBeTruthy();
  });
});
