import { act, renderHook } from '@testing-library/react-native';

import { useSwipeStore } from '@/shared/lib';
import type { Scroller } from '@/shared/ui';

import { useDragReorder } from './use-drag-reorder';

const IDS = ['a', 'b', 'c'];
const ROW = 100;
const GAP = 8;

function makeScroller(): jest.Mocked<Scroller> {
  return {
    ref: { current: null },
    enabled: true,
    setEnabled: jest.fn(),
    offset: jest.fn(() => 0),
    scrollBy: jest.fn(),
    measureViewport: jest.fn((done) => {
      done({ top: 100, bottom: 700 });
    }),
    onScroll: jest.fn(),
    onLayout: jest.fn(),
    onContentSizeChange: jest.fn(),
  };
}

async function setUp(scroller = makeScroller()) {
  const onMove = jest.fn();
  const view = await renderHook(() => useDragReorder({ ids: IDS, onMove, scroller }));
  await act(() => {
    IDS.forEach((id, index) => {
      view.result.current.measure(id, {
        x: 0,
        y: index * (ROW + GAP),
        width: 300,
        height: ROW,
      });
    });
  });
  return { view, onMove, scroller };
}

describe('useDragReorder', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('lifts a row, tracks the target slot and reports the move on release', async () => {
    const { view, onMove, scroller } = await setUp();

    await act(() => {
      view.result.current.begin('a');
    });
    expect(view.result.current.active).toEqual({ id: 'a', from: 0, to: 0, step: ROW + GAP });
    expect(scroller.setEnabled).toHaveBeenLastCalledWith(false);

    await act(() => {
      view.result.current.move('a', ROW + GAP + 10, 300);
    });
    expect(view.result.current.active?.to).toBe(1);

    await act(() => {
      view.result.current.move('a', 2 * (ROW + GAP), 400);
    });
    expect(view.result.current.active?.to).toBe(2);

    await act(() => {
      view.result.current.end('a');
    });
    await act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(onMove).toHaveBeenCalledWith(0, 2);
    expect(view.result.current.active).toBeNull();
    expect(scroller.setEnabled).toHaveBeenLastCalledWith(true);
  });

  it('keeps the row lifted while it settles and ignores the finger meanwhile', async () => {
    const { view, onMove } = await setUp();
    await act(() => {
      view.result.current.begin('a');
      view.result.current.move('a', ROW + GAP, 300);
    });

    await act(() => {
      view.result.current.end('a');
    });
    expect(view.result.current.active?.id).toBe('a');
    expect(onMove).not.toHaveBeenCalled();

    await act(() => {
      view.result.current.move('a', 3 * (ROW + GAP), 300);
    });
    expect(view.result.current.active?.to).toBe(1);

    await act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(view.result.current.active).toBeNull();
    expect(onMove).toHaveBeenCalledWith(0, 1);
  });

  it('does not report a move when the row is dropped in its own slot', async () => {
    const { view, onMove } = await setUp();

    await act(() => {
      view.result.current.begin('b');
      view.result.current.move('b', 15, 300);
      view.result.current.end('b');
    });
    await act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(onMove).not.toHaveBeenCalled();
  });

  it('does not start before every row is measured', async () => {
    const onMove = jest.fn();
    const scroller = makeScroller();
    const view = await renderHook(() => useDragReorder({ ids: IDS, onMove, scroller }));

    await act(() => {
      view.result.current.begin('a');
    });

    expect(view.result.current.active).toBeNull();
    expect(scroller.setEnabled).not.toHaveBeenCalled();
  });

  it('scrolls the list while the finger is held near the bottom edge', async () => {
    const { view, scroller } = await setUp();

    await act(() => {
      view.result.current.begin('a');
      view.result.current.move('a', 50, 690);
    });
    await act(() => {
      jest.advanceTimersByTime(32);
    });

    expect(scroller.scrollBy).toHaveBeenCalled();
    expect(scroller.scrollBy.mock.calls.every(([delta]) => delta > 0)).toBe(true);

    await act(() => {
      view.result.current.end('a');
    });
    await act(() => {
      jest.advanceTimersByTime(300);
    });
  });

  it('counts the scrolled distance into the dragged position', async () => {
    const { view, scroller } = await setUp();
    await act(() => {
      view.result.current.begin('a');
    });

    scroller.offset.mockReturnValue(ROW + GAP);
    await act(() => {
      view.result.current.move('a', 0, 300);
    });

    expect(view.result.current.active?.to).toBe(1);

    await act(() => {
      view.result.current.end('a');
    });
    await act(() => {
      jest.advanceTimersByTime(300);
    });
  });

  it('keeps the list still while the finger is away from the edges', async () => {
    const { view, scroller } = await setUp();

    await act(() => {
      view.result.current.begin('a');
      view.result.current.move('a', 20, 400);
    });
    await act(() => {
      jest.advanceTimersByTime(100);
    });

    expect(scroller.scrollBy).not.toHaveBeenCalled();

    await act(() => {
      view.result.current.end('a');
    });
    await act(() => {
      jest.advanceTimersByTime(300);
    });
  });

  it('drops the drag without moving anything when the system cancels the touch', async () => {
    const { view, onMove, scroller } = await setUp();
    await act(() => {
      view.result.current.begin('a');
      view.result.current.move('a', 2 * (ROW + GAP), 690);
    });
    expect(view.result.current.active?.to).toBe(2);
    await act(() => {
      view.result.current.cancel('a');
    });
    await act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(onMove).not.toHaveBeenCalled();
    expect(view.result.current.active).toBeNull();
    expect(scroller.setEnabled).toHaveBeenLastCalledWith(true);
    await act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(scroller.scrollBy).not.toHaveBeenCalled();
  });

  it('ignores the end of a touch that does not own the drag', async () => {
    const { view, onMove } = await setUp();

    await act(() => {
      view.result.current.begin('a');
      view.result.current.begin('b');
      view.result.current.move('b', 300, 400);
      view.result.current.end('b');
    });

    expect(view.result.current.active?.id).toBe('a');
    expect(onMove).not.toHaveBeenCalled();

    await act(() => {
      view.result.current.end('a');
    });
    await act(() => {
      jest.advanceTimersByTime(300);
    });
  });

  it('stops the timer and gives the scrolling back when it unmounts mid-drag', async () => {
    const { view, scroller } = await setUp();
    await act(() => {
      view.result.current.begin('a');
      view.result.current.move('a', 0, 690);
    });

    await view.unmount();
    await act(() => {
      jest.advanceTimersByTime(100);
    });

    expect(scroller.scrollBy).not.toHaveBeenCalled();
    expect(scroller.setEnabled).toHaveBeenLastCalledWith(true);
  });

  it('closes an open swipe row when a row is lifted', async () => {
    const { view } = await setUp();
    await act(() => {
      useSwipeStore.getState().open('b');
    });

    await act(() => {
      view.result.current.begin('a');
    });

    expect(useSwipeStore.getState().openRowId).toBeNull();

    await act(() => {
      view.result.current.end('a');
    });
    await act(() => {
      jest.advanceTimersByTime(300);
    });
  });

  it('scrolls up while the finger is held near the top edge', async () => {
    const { view, scroller } = await setUp();

    await act(() => {
      view.result.current.begin('c');
      view.result.current.move('c', -20, 110);
    });
    await act(() => {
      jest.advanceTimersByTime(32);
    });

    expect(scroller.scrollBy).toHaveBeenCalled();
    expect(scroller.scrollBy.mock.calls.every(([delta]) => delta < 0)).toBe(true);

    await act(() => {
      view.result.current.end('c');
    });
    await act(() => {
      jest.advanceTimersByTime(300);
    });
  });
});
