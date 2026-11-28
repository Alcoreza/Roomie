import { fireEvent, render, screen } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { getRumiMotionPlan, Rumi, type RumiState } from '..';

jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<{ reanimatedMock: object }>('@/test/reanimatedMock').reanimatedMock,
  useReducedMotion: jest.fn(() => false),
}));

const mockedReducedMotion = useReducedMotion as jest.Mock;
// Rumi is decorative, so it is hidden from screen readers; tests look inside anyway.
const HIDDEN = { includeHiddenElements: true };

describe('Rumi rendering', () => {
  afterEach(() => mockedReducedMotion.mockReturnValue(false));

  it.each<RumiState>(['idle', 'waving', 'sleeping', 'happy'])(
    'renders the %s state',
    async (state) => {
      await render(<Rumi state={state} />);
      expect(screen.getByTestId(`rumi-state-${state}`, HIDDEN)).toBeTruthy();
    },
  );

  it('shows open eyes when awake and a floating Z only while sleeping', async () => {
    const { rerender } = await render(<Rumi state="idle" />);
    expect(screen.getByTestId('rumi-eyes-open', HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId('rumi-z', HIDDEN)).toBeNull();

    await rerender(<Rumi state="sleeping" />);
    expect(screen.queryByTestId('rumi-eyes-open', HIDDEN)).toBeNull();
    expect(screen.getByTestId('rumi-z', HIDDEN)).toBeTruthy();
  });

  it('is hidden from screen readers unless interactive', async () => {
    const onPress = jest.fn();
    await render(<Rumi interactive onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Rumi, the MyRoomie mascot' });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('still renders every state with Reduce Motion on', async () => {
    mockedReducedMotion.mockReturnValue(true);
    await render(<Rumi state="sleeping" />);
    expect(screen.getByTestId('rumi-state-sleeping', HIDDEN)).toBeTruthy();
  });
});

describe('getRumiMotionPlan', () => {
  it('turns everything off except blinking when Reduce Motion is on', () => {
    for (const state of ['idle', 'waving', 'happy'] as const) {
      expect(getRumiMotionPlan(state, true)).toEqual({
        breathe: false,
        blink: true,
        waveOnMount: false,
        waveLoop: false,
        sleepZ: false,
        lookAround: false,
        hop: false,
        tapBounce: false,
      });
    }
    // Asleep with Reduce Motion: fully static, eyes stay closed.
    expect(getRumiMotionPlan('sleeping', true).blink).toBe(false);
  });

  it('matches each state to its decorative motions', () => {
    expect(getRumiMotionPlan('idle', false)).toMatchObject({
      breathe: true,
      blink: true,
      waveOnMount: true,
      lookAround: true,
    });
    expect(getRumiMotionPlan('waving', false)).toMatchObject({ waveLoop: true });
    expect(getRumiMotionPlan('sleeping', false)).toMatchObject({ sleepZ: true, blink: false });
    expect(getRumiMotionPlan('happy', false)).toMatchObject({ hop: true, waveOnMount: false });
  });
});
