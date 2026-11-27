import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { SEED_IDS } from '@/data/mock/seed';
import { ALEX, getTestBackend, renderSignedIn } from '@/test/render';

import { LatestMeralcoCard } from '../LatestMeralcoCard';

jest.mock('@/data', () => jest.requireActual('@/test/testData').createTestDataModule());
jest.mock('expo-router', () => jest.requireActual('@/test/render').expoRouterMock());

const roomId = SEED_IDS.rooms.narra;

describe('Home: latest Meralco card', () => {
  afterEach(() => getTestBackend().devTools.resetData());

  it('shows a loading skeleton first, then the latest top-up', async () => {
    await renderSignedIn(<LatestMeralcoCard roomId={roomId} />);
    expect(screen.getByTestId('latest-meralco-loading')).toBeTruthy();

    expect(await screen.findByTestId('latest-meralco')).toBeTruthy();
    expect(screen.getByTestId('latest-meralco-amount')).toHaveTextContent('₱300.00');
    expect(screen.getAllByText(/Carlo Mendoza/).length).toBeGreaterThan(0);
    // Share status for the three roommates who did not pay.
    await waitFor(() => expect(screen.getByText(/of 3 settled/)).toBeTruthy());
  });

  it('shows the empty state when the room has no Meralco load', async () => {
    const backend = getTestBackend();
    await backend.repositories.auth.signIn({ email: ALEX.email, password: 'x' });
    const all = await backend.repositories.expenses.list(roomId);
    for (const e of all.filter((x) => x.category === 'meralco')) {
      // Alex is the owner, so Alex may void any record.
      await backend.repositories.expenses.void(e.id, SEED_IDS.members.alex);
    }

    await renderSignedIn(<LatestMeralcoCard roomId={roomId} />);
    expect(await screen.findByTestId('latest-meralco-empty')).toBeTruthy();
    expect(screen.getByText('No Meralco load yet')).toBeTruthy();
  });

  it('shows a retryable error and recovers', async () => {
    await renderSignedIn(<LatestMeralcoCard roomId={roomId} />, {
      beforeRender: (b) => b.devTools.setFailureMode('network'),
    });

    expect(await screen.findByTestId('latest-meralco-error')).toBeTruthy();
    expect(screen.getByText(/offline/i)).toBeTruthy();

    getTestBackend().devTools.setFailureMode('none');
    await fireEvent.press(screen.getByTestId('latest-meralco-error-state-retry'));
    expect(await screen.findByTestId('latest-meralco')).toBeTruthy();
  });
});
