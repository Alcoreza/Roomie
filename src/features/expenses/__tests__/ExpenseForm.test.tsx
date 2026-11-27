import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { SEED_IDS } from '@/data/mock/seed';
import { getTestBackend, mockRouter, renderSignedIn } from '@/test/render';

import { ExpenseForm } from '../ExpenseForm';

jest.mock('@/data', () => jest.requireActual('@/test/testData').createTestDataModule());
jest.mock('expo-router', () => jest.requireActual('@/test/render').expoRouterMock());

const roomId = SEED_IDS.rooms.narra;

async function renderMeralcoForm() {
  const utils = await renderSignedIn(<ExpenseForm roomId={roomId} fixedCategory="meralco" />);
  await screen.findByTestId('expense-amount');
  return utils;
}

describe('Add Meralco Load form', () => {
  afterEach(() => {
    getTestBackend().devTools.resetData();
    jest.clearAllMocks();
  });

  it('previews an equal split of every member share before saving', async () => {
    await renderMeralcoForm();
    expect(screen.getByTestId('split-preview')).toHaveTextContent(/Enter an amount/);

    await fireEvent.changeText(screen.getByTestId('expense-amount'), '400');

    const preview = screen.getByTestId('split-preview');
    expect(within(preview).getAllByTestId('split-preview-row')).toHaveLength(4);
    expect(within(preview).getAllByText('₱100.00')).toHaveLength(4);
    expect(screen.getByTestId('split-preview-explain')).toHaveTextContent(
      '₱400.00 ÷ 4 people = ₱100.00 each.',
    );
    // Alex paid, so the other three owe ₱300.00 in total.
    expect(screen.getByTestId('split-preview-others-owe')).toHaveTextContent('₱300.00');
  });

  it('gives the leftover centavo to the payer and updates when people are excluded', async () => {
    await renderMeralcoForm();
    await fireEvent.changeText(screen.getByTestId('expense-amount'), '100');
    // Exclude Dana (the fourth roommate) from the split.
    await fireEvent.press(screen.getByTestId('expense-participants-3'));

    const preview = screen.getByTestId('split-preview');
    expect(within(preview).getAllByTestId('split-preview-row')).toHaveLength(3);
    expect(within(preview).getByText('₱33.34')).toBeTruthy();
    expect(within(preview).getAllByText('₱33.33')).toHaveLength(2);
    expect(screen.getByTestId('split-preview-explain')).toHaveTextContent(/extra ₱0.01/);
  });

  it('blocks invalid amounts with a visible message', async () => {
    await renderMeralcoForm();
    await fireEvent.press(screen.getByTestId('expense-review'));
    expect(await screen.findByText(/Enter an amount\./)).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('expense-amount'), '0');
    await fireEvent.press(screen.getByTestId('expense-review'));
    expect(await screen.findByText(/more than ₱0\.00/)).toBeTruthy();
    expect(screen.queryByTestId('expense-confirm')).toBeNull();
  });

  it('keeps the typed amount to two decimals', async () => {
    await renderMeralcoForm();
    await fireEvent.changeText(screen.getByTestId('expense-amount'), '12.345');
    expect(screen.getByTestId('expense-amount').props.value).toBe('12.34');
  });

  it('requires the payer in the split', async () => {
    await renderMeralcoForm();
    await fireEvent.changeText(screen.getByTestId('expense-amount'), '400');
    // Alex (the payer) is first; remove Alex from the split.
    await fireEvent.press(screen.getByTestId('expense-participants-0'));
    expect(screen.getByTestId('split-preview')).toHaveTextContent(/Include the person who paid/);
    await fireEvent.press(screen.getByTestId('expense-review'));
    // The field itself shows the error, not only the preview hint.
    expect(await screen.findAllByText(/Include the person who paid in the split\./)).toHaveLength(
      2,
    );
    expect(screen.queryByTestId('expense-confirm')).toBeNull();
  });

  it('saves once after confirmation, even if confirm is tapped twice, and goes back', async () => {
    const backend = getTestBackend();
    await renderMeralcoForm();
    const before = (await backend.repositories.expenses.list(roomId)).length;

    await fireEvent.changeText(screen.getByTestId('expense-amount'), '400');
    await fireEvent.press(screen.getByTestId('expense-review'));
    const confirm = await screen.findByTestId('expense-confirm-confirm');
    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    const after = await backend.repositories.expenses.list(roomId);
    expect(after).toHaveLength(before + 1);
    const latest = await backend.repositories.expenses.getLatestMeralco(roomId);
    expect(latest?.amountCentavos).toBe(40000);
    expect(latest?.shares.map((s) => s.amountCentavos)).toEqual([10000, 10000, 10000, 10000]);
  });

  it('records a prepaid "no split" turn with no debts', async () => {
    const backend = getTestBackend();
    await renderMeralcoForm();
    await fireEvent.changeText(screen.getByTestId('expense-amount'), '300');
    await fireEvent.press(screen.getByTestId('split-mode-none'));

    expect(screen.queryByTestId('expense-participants-0')).toBeNull();
    expect(screen.getByTestId('split-preview-explain')).toHaveTextContent(/Nobody owes anything/);

    await fireEvent.press(screen.getByTestId('expense-review'));
    await fireEvent.press(await screen.findByTestId('expense-confirm-confirm'));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());

    const latest = await backend.repositories.expenses.getLatestMeralco(roomId);
    expect(latest).toMatchObject({ meralcoBilling: 'prepaid', splitMode: 'none' });
    expect(latest?.shares).toHaveLength(1);
  });

  it('always splits a postpaid bill', async () => {
    await renderMeralcoForm();
    await fireEvent.press(screen.getByTestId('meralco-billing-postpaid'));
    expect(screen.queryByTestId('split-mode-none')).toBeNull();
    expect(screen.getByText('Bill amount')).toBeTruthy();
    expect(screen.getByTestId('expense-participants-0')).toBeTruthy();
  });
});
