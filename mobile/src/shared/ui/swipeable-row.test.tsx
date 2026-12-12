import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { useSwipeStore } from '@/shared/lib';

import { AppText } from './app-text';
import { SWIPE_CLOSE_LABEL, SwipeableRow } from './swipeable-row';

function renderRow(rowId: string, onAction: () => void) {
  return render(
    <SwipeableRow
      rowId={rowId}
      actionLabel="Удалить"
      actionAccessibilityLabel={`Удалить ${rowId}`}
      onAction={onAction}
    >
      <AppText>{`Строка ${rowId}`}</AppText>
    </SwipeableRow>,
  );
}

describe('SwipeableRow', () => {
  beforeEach(() => {
    useSwipeStore.setState({ openRowId: null });
  });

  it('shows the row and exposes the delete action to screen readers', async () => {
    await renderRow('a', jest.fn());

    expect(screen.getByText('Строка a')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Удалить a' })).toBeOnTheScreen();
  });

  it('runs the action when delete is pressed and closes the row', async () => {
    const onAction = jest.fn();
    await renderRow('a', onAction);
    await act(() => {
      useSwipeStore.getState().open('a');
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Удалить a' }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(useSwipeStore.getState().openRowId).toBeNull();
  });

  it('covers an open row so a tap closes it instead of pressing the content', async () => {
    await renderRow('a', jest.fn());
    await act(() => {
      useSwipeStore.getState().open('a');
    });

    await fireEvent.press(screen.getByLabelText(SWIPE_CLOSE_LABEL));

    expect(useSwipeStore.getState().openRowId).toBeNull();
    expect(screen.queryByLabelText(SWIPE_CLOSE_LABEL)).not.toBeOnTheScreen();
  });

  it('keeps only one row open', async () => {
    await render(
      <>
        <SwipeableRow
          rowId="a"
          actionLabel="Удалить"
          actionAccessibilityLabel="Удалить a"
          onAction={jest.fn()}
        >
          <AppText>Строка a</AppText>
        </SwipeableRow>
        <SwipeableRow
          rowId="b"
          actionLabel="Удалить"
          actionAccessibilityLabel="Удалить b"
          onAction={jest.fn()}
        >
          <AppText>Строка b</AppText>
        </SwipeableRow>
      </>,
    );

    await act(() => {
      useSwipeStore.getState().open('a');
    });
    expect(screen.getAllByLabelText(SWIPE_CLOSE_LABEL)).toHaveLength(1);

    await act(() => {
      useSwipeStore.getState().open('b');
    });

    expect(screen.getAllByLabelText(SWIPE_CLOSE_LABEL)).toHaveLength(1);
    expect(useSwipeStore.getState().openRowId).toBe('b');
  });

  it('forgets an open row when it unmounts', async () => {
    const { unmount } = await renderRow('a', jest.fn());
    await act(() => {
      useSwipeStore.getState().open('a');
    });

    await unmount();

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });

  it('starts closed when a recycled cell receives another row', async () => {
    const { rerender } = await renderRow('a', jest.fn());
    await act(() => {
      useSwipeStore.getState().open('a');
    });

    await rerender(
      <SwipeableRow
        rowId="b"
        actionLabel="Удалить"
        actionAccessibilityLabel="Удалить b"
        onAction={jest.fn()}
      >
        <AppText>Строка b</AppText>
      </SwipeableRow>,
    );

    expect(screen.queryByLabelText(SWIPE_CLOSE_LABEL)).not.toBeOnTheScreen();
  });
});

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

function offersToTakeGesture(
  content: { props: Record<string, (event: unknown) => boolean> },
  event: unknown,
) {
  content.props.onMoveShouldSetResponderCapture?.(event);
  return content.props.onMoveShouldSetResponder?.(event);
}

describe('SwipeableRow gestures', () => {
  beforeEach(() => {
    useSwipeStore.setState({ openRowId: null });
  });

  it('ignores a mostly vertical drag so lists keep scrolling', async () => {
    await renderRow('a', jest.fn());
    const content = screen.getByTestId('swipeable-row-content');

    content.props.onStartShouldSetResponder(touchEvent({ x: 200, y: 300 }, { x: 200, y: 300 }, 10));
    const takes = offersToTakeGesture(
      content,
      touchEvent({ x: 200, y: 300 }, { x: 180, y: 380 }, 50),
    );

    expect(takes).toBe(false);
  });

  it('takes a horizontal drag and opens the action on release', async () => {
    await renderRow('a', jest.fn());
    const content = screen.getByTestId('swipeable-row-content');
    const start = { x: 300, y: 300 };
    const end = { x: 180, y: 304 };

    content.props.onStartShouldSetResponder(touchEvent(start, start, 10));
    expect(offersToTakeGesture(content, touchEvent(start, end, 50))).toBe(true);
    await act(() => {
      content.props.onResponderGrant(touchEvent(start, start, 10));
      content.props.onResponderMove(touchEvent(start, end, 50));
      content.props.onResponderRelease(touchEvent(start, end, 60));
    });

    expect(useSwipeStore.getState().openRowId).toBe('a');
  });

  it('keeps the row closed after a short drag', async () => {
    await renderRow('a', jest.fn());
    const content = screen.getByTestId('swipeable-row-content');
    const start = { x: 300, y: 300 };
    const end = { x: 280, y: 301 };

    await act(() => {
      content.props.onResponderGrant(touchEvent(start, start, 10));
      content.props.onResponderMove(touchEvent(start, end, 400));
      content.props.onResponderRelease(touchEvent(start, end, 800));
    });

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });
});
