import { act } from '@testing-library/react-native';

import { deleteWithUndo, UNDO_WINDOW_MS, useHiddenIdsStore } from './delete-with-undo';
import { useNoticeStore } from './notice-store';

async function advance(ms: number): Promise<void> {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    await Promise.resolve();
  });
}

describe('deleteWithUndo', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useNoticeStore.setState({ notice: null, queue: [] });
  });

  it('hides the item and offers to undo, deleting only after the window', async () => {
    const commit = jest.fn().mockResolvedValue(undefined);

    deleteWithUndo({ id: 'a', message: 'Слово удалено', commit });

    expect(useHiddenIdsStore.getState().hiddenIds).toEqual(['a']);
    expect(useNoticeStore.getState().notice).toMatchObject({
      message: 'Слово удалено',
      actionLabel: 'Отменить',
    });
    expect(commit).not.toHaveBeenCalled();

    await advance(UNDO_WINDOW_MS);

    expect(commit).toHaveBeenCalledTimes(1);
    expect(useHiddenIdsStore.getState().hiddenIds).toEqual([]);
  });

  it('deletes at once when the user dismisses the notice and not a second time later', async () => {
    const commit = jest.fn().mockResolvedValue(undefined);
    deleteWithUndo({ id: 'a', message: 'Слово удалено', commit });

    await act(async () => {
      useNoticeStore.getState().notice?.onDismiss?.();
      await Promise.resolve();
    });

    expect(commit).toHaveBeenCalledTimes(1);
    expect(useHiddenIdsStore.getState().hiddenIds).toEqual([]);

    await advance(UNDO_WINDOW_MS);

    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('cannot be undone after the notice was dismissed', async () => {
    const commit = jest.fn().mockResolvedValue(undefined);
    deleteWithUndo({ id: 'a', message: 'Слово удалено', commit });
    const notice = useNoticeStore.getState().notice;

    await act(async () => {
      notice?.onDismiss?.();
      notice?.onAction?.();
      await Promise.resolve();
    });

    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('never deletes when the user undoes it', async () => {
    const commit = jest.fn().mockResolvedValue(undefined);
    deleteWithUndo({ id: 'a', message: 'Слово удалено', commit });

    act(() => {
      useNoticeStore.getState().notice?.onAction?.();
    });
    await advance(UNDO_WINDOW_MS);

    expect(useHiddenIdsStore.getState().hiddenIds).toEqual([]);
    expect(commit).not.toHaveBeenCalled();
  });

  it('brings the item back and says why when the deletion fails', async () => {
    const commit = jest.fn().mockRejectedValue(new Error('boom'));
    deleteWithUndo({ id: 'a', message: 'Слово удалено', commit });

    await advance(UNDO_WINDOW_MS);

    expect(useHiddenIdsStore.getState().hiddenIds).toEqual([]);
    expect(useNoticeStore.getState().notice?.message).toEqual(expect.any(String));
    expect(useNoticeStore.getState().notice?.actionLabel).toBeUndefined();
  });

  it('starts the undo window only when the notice is shown', async () => {
    const commit = jest.fn().mockResolvedValue(undefined);
    deleteWithUndo({ id: 'a', message: 'Слово удалено', commit });
    deleteWithUndo({ id: 'b', message: 'Слово удалено', commit });

    await advance(UNDO_WINDOW_MS);
    expect(commit).toHaveBeenCalledTimes(1);

    await act(() => {
      useNoticeStore.getState().hide();
    });
    await advance(UNDO_WINDOW_MS - 1);
    expect(commit).toHaveBeenCalledTimes(1);

    await advance(1);
    expect(commit).toHaveBeenCalledTimes(2);
  });
});
