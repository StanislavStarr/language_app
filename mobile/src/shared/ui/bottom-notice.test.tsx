import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { BottomNotice } from './bottom-notice';

const BASE = { durationMs: 3000, leaving: false, reduceMotion: false };

type Touch = { x: number; y: number };

function touchEvent(start: Touch, current: Touch, timestamp: number) {
  return {
    touchHistory: {
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: timestamp,
      numberActiveTouches: 1,
      touchBank: [
        {
          touchActive: true,
          startPageX: start.x,
          startPageY: start.y,
          startTimeStamp: 0,
          currentPageX: current.x,
          currentPageY: current.y,
          currentTimeStamp: timestamp,
          previousPageX: start.x,
          previousPageY: start.y,
          previousTimeStamp: 0,
        },
      ],
    },
    nativeEvent: { touches: [], changedTouches: [], identifier: 0 },
  };
}

async function swipe(from: Touch, to: Touch) {
  const notice = screen.getByTestId('bottom-notice');
  await act(async () => {
    notice.props.onResponderGrant?.(touchEvent(from, from, 10));
    notice.props.onResponderMove?.(touchEvent(from, to, 60));
    notice.props.onResponderRelease?.(touchEvent(from, to, 400));
  });
}

describe('BottomNotice', () => {
  it('shows the message without an action', async () => {
    await render(<BottomNotice {...BASE} message="Слово добавлено" />);

    expect(screen.getByText('Слово добавлено')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('offers undo and reports the press', async () => {
    const onAction = jest.fn();
    await render(
      <BottomNotice {...BASE} message="Слово удалено" actionLabel="Отменить" onAction={onAction} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Отменить' }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('reports a dismissal on a tap on the message, not on undo', async () => {
    const onAction = jest.fn();
    const onDismiss = jest.fn();
    await render(
      <BottomNotice
        {...BASE}
        message="Слово удалено"
        actionLabel="Отменить"
        onAction={onAction}
        onDismiss={onDismiss}
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Отменить' }));
    expect(onDismiss).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Слово удалено'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it.each([
    { name: 'to the right', to: { x: 280, y: 100 } },
    { name: 'to the left', to: { x: 20, y: 100 } },
    { name: 'down', to: { x: 150, y: 150 } },
  ])('reports a dismissal on a swipe $name', async ({ to }) => {
    const onDismiss = jest.fn();
    await render(<BottomNotice {...BASE} message="Готово" onDismiss={onDismiss} />);

    await swipe({ x: 150, y: 100 }, to);

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('claims the gesture only after a real movement and only when it can be dismissed', async () => {
    const start = { x: 150, y: 100 };
    await render(<BottomNotice {...BASE} message="Готово" onDismiss={jest.fn()} />);
    const notice = screen.getByTestId('bottom-notice');
    const claims = (end: Touch, timestamp: number) => {
      const event = touchEvent(start, end, timestamp);
      notice.props.onMoveShouldSetResponderCapture(event);
      return notice.props.onMoveShouldSetResponder(event);
    };

    expect(claims({ x: 154, y: 100 }, 40)).toBe(false);
    expect(claims({ x: 170, y: 100 }, 80)).toBe(true);
  });

  it('claims a downward movement but not an upward one', async () => {
    const start = { x: 150, y: 100 };
    await render(<BottomNotice {...BASE} message="Готово" onDismiss={jest.fn()} />);
    const notice = screen.getByTestId('bottom-notice');
    const claims = (end: Touch, timestamp: number) => {
      const event = touchEvent(start, end, timestamp);
      notice.props.onMoveShouldSetResponderCapture(event);
      return notice.props.onMoveShouldSetResponder(event);
    };

    expect(claims({ x: 150, y: 70 }, 40)).toBe(false);
    expect(claims({ x: 150, y: 150 }, 80)).toBe(true);
  });

  it('does not claim any gesture without a dismissal handler', async () => {
    const start = { x: 150, y: 100 };
    await render(<BottomNotice {...BASE} message="Готово" />);
    const notice = screen.getByTestId('bottom-notice');
    const event = touchEvent(start, { x: 250, y: 100 }, 40);

    notice.props.onMoveShouldSetResponderCapture(event);

    expect(notice.props.onMoveShouldSetResponder(event)).toBe(false);
  });

  it('keeps the notice after a short swipe', async () => {
    const onDismiss = jest.fn();
    await render(<BottomNotice {...BASE} message="Готово" onDismiss={onDismiss} />);

    await swipe({ x: 150, y: 100 }, { x: 165, y: 105 });

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it.each([
    { leaving: false, reduceMotion: true },
    { leaving: true, reduceMotion: false },
  ])('renders while leaving=$leaving reduceMotion=$reduceMotion', async (state) => {
    await render(<BottomNotice {...BASE} {...state} message="Готово" />);

    expect(screen.getByText('Готово')).toBeOnTheScreen();
  });
});
