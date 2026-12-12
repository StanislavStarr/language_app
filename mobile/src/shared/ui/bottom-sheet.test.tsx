import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';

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

function grabZone() {
  return screen.getByTestId('bottom-sheet-grabber');
}

describe('BottomSheet', () => {
  it('shows its content and closes from the dimmed area', async () => {
    const onClose = jest.fn();
    await render(
      <BottomSheet onClose={onClose}>
        <AppText>Содержимое</AppText>
      </BottomSheet>,
    );

    await fireEvent.press(
      screen.getByRole('button', { name: 'Закрыть окно', includeHiddenElements: true }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes after the handle is pulled far down', async () => {
    jest.useFakeTimers();
    const onClose = jest.fn();
    await render(
      <BottomSheet onClose={onClose}>
        <AppText>Содержимое</AppText>
      </BottomSheet>,
    );
    const zone = grabZone();
    const start = { x: 200, y: 300 };
    const end = { x: 200, y: 460 };

    await act(async () => {
      zone.props.onResponderGrant?.(touchEvent(start, start, 10));
      zone.props.onResponderMove?.(touchEvent(start, end, 60));
      zone.props.onResponderRelease?.(touchEvent(start, end, 80));
      await jest.advanceTimersByTimeAsync(400);
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('stays open after a short pull', async () => {
    jest.useFakeTimers();
    const onClose = jest.fn();
    await render(
      <BottomSheet onClose={onClose}>
        <AppText>Содержимое</AppText>
      </BottomSheet>,
    );
    const zone = grabZone();
    const start = { x: 200, y: 300 };
    const end = { x: 200, y: 330 };

    await act(async () => {
      zone.props.onResponderGrant?.(touchEvent(start, start, 10));
      zone.props.onResponderMove?.(touchEvent(start, end, 600));
      zone.props.onResponderRelease?.(touchEvent(start, end, 1200));
      await jest.advanceTimersByTimeAsync(400);
    });

    expect(onClose).not.toHaveBeenCalled();
    jest.useRealTimers();
  });
});
