import { act, renderHook } from '@testing-library/react-native';

import type { ActiveSelection } from './use-reader-selection';
import { SELECTION_SETTLE_MS, useSettledSelection } from './use-settled-selection';

function selection(charStart: number, charEnd = charStart + 4): ActiveSelection {
  return {
    span: { paragraphId: 1, charStart, charEnd },
    preview: 'word',
    sentence: 'A word.',
    wordCount: 1,
    withinLimits: true,
    wholeWords: { start: charStart, end: charEnd },
    needsSnap: false,
    chapterIndex: 0,
  };
}

function renderSettled(onSettled: (selection: ActiveSelection) => void, first: ActiveSelection) {
  return renderHook<undefined, ActiveSelection | null>(
    (current) => {
      useSettledSelection(current, onSettled);
    },
    { initialProps: first },
  );
}

describe('useSettledSelection', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reports a selection once it has stayed the same for the settle time', async () => {
    const onSettled = jest.fn();
    const first = selection(2);
    await renderHook(() => {
      useSettledSelection(first, onSettled);
    });

    await act(async () => {
      await jest.advanceTimersByTimeAsync(SELECTION_SETTLE_MS - 1);
    });
    expect(onSettled).not.toHaveBeenCalled();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(1);
    });
    expect(onSettled).toHaveBeenCalledWith(first);
  });

  it('restarts the wait while the selection keeps moving', async () => {
    const onSettled = jest.fn();
    const { rerender } = await renderSettled(onSettled, selection(2));

    await act(async () => {
      await jest.advanceTimersByTimeAsync(SELECTION_SETTLE_MS - 100);
    });
    const moved = selection(2, 9);
    await rerender(moved);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(SELECTION_SETTLE_MS - 100);
    });
    expect(onSettled).not.toHaveBeenCalled();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(100);
    });
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledWith(moved);
  });

  it('does not report the same place twice, but reports it again after it was cleared', async () => {
    const onSettled = jest.fn();
    const { rerender } = await renderSettled(onSettled, selection(2));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(SELECTION_SETTLE_MS);
    });

    await rerender(selection(2));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(SELECTION_SETTLE_MS);
    });
    expect(onSettled).toHaveBeenCalledTimes(1);

    await rerender(null);
    await rerender(selection(2));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(SELECTION_SETTLE_MS);
    });
    expect(onSettled).toHaveBeenCalledTimes(2);
  });

  it('reports nothing for a selection that was cleared in time', async () => {
    const onSettled = jest.fn();
    const { rerender } = await renderSettled(onSettled, selection(2));

    await rerender(null);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(SELECTION_SETTLE_MS * 2);
    });

    expect(onSettled).not.toHaveBeenCalled();
  });
});
