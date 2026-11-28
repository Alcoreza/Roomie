import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { SEED_IDS } from '@/data/mock/seed';
import { amountOwed } from '@/domain/calculateBalances';
import { BEA, getTestBackend, mockRouter, renderSignedIn } from '@/test/render';

import { RecordSettlementScreen } from '../RecordSettlementScreen';

jest.mock('@/data', () => jest.requireActual('@/test/testData').createTestDataModule());
jest.mock('expo-router', () => jest.requireActual('@/test/render').expoRouterMock());

const roomId = SEED_IDS.rooms.narra;
const { bea, alex } = SEED_IDS.members;

describe('Record settlement', () => {
  afterEach(() => {
    getTestBackend().devTools.resetData();
    jest.clearAllMocks();
  });

  it('prefills from a balance card and reduces the mocked balance exactly once', async () => {
    const backend = getTestBackend();
    await backend.repositories.auth.signIn({ email: BEA.email, password: 'x' });
    const owedBefore = amountOwed(
      await backend.repositories.balances.getRoomBalances(roomId),
      bea,
      alex,
    );
    expect(owedBefore).toBeGreaterThan(0);

    await renderSignedIn(
      <RecordSettlementScreen
        roomId={roomId}
        prefill={{ fromMemberId: bea, toMemberId: alex, amountCentavos: 2000 }}
      />,
      { user: BEA },
    );

    const amount = await screen.findByTestId('settlement-amount');
    expect(amount.props.value).toBe('20.00');

    await fireEvent.press(screen.getByTestId('method-gcash'));
    await fireEvent.press(screen.getByTestId('settlement-review'));
    const confirm = await screen.findByTestId('settlement-confirm-confirm');
    expect(screen.getByTestId('settlement-confirm')).toHaveTextContent(/GCash/);

    // A double tap must not record two payments.
    await fireEvent.press(confirm);
    await fireEvent.press(confirm);
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));

    const owedAfter = amountOwed(
      await backend.repositories.balances.getRoomBalances(roomId),
      bea,
      alex,
    );
    expect(owedBefore - owedAfter).toBe(2000);
    const settlements = await backend.repositories.settlements.list(roomId);
    expect(settlements.filter((s) => s.amountCentavos === 2000)).toHaveLength(1);
  });

  it('blocks a payment that is more than what is owed', async () => {
    await renderSignedIn(
      <RecordSettlementScreen
        roomId={roomId}
        prefill={{ fromMemberId: bea, toMemberId: alex, amountCentavos: 999_900 }}
      />,
      { user: BEA },
    );
    expect(await screen.findByTestId('overpay-warning')).toHaveTextContent(/can't be more/);
    await fireEvent.press(screen.getByTestId('settlement-review'));
    expect(screen.queryByTestId('settlement-confirm-confirm')).toBeNull();
  });

  it('ignores a prefill for someone who is not a room member', async () => {
    await renderSignedIn(
      <RecordSettlementScreen roomId={roomId} prefill={{ fromMemberId: 'not-a-member' }} />,
      { user: BEA },
    );
    await screen.findByTestId('settlement-form');
    // Defaults to the signed-in member as the sender instead.
    expect(screen.getByTestId('settlement-from-1').props.accessibilityState.checked).toBe(true);
  });
});
