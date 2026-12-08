import { act } from '@testing-library/react-native';

import { UNDO_WINDOW_MS } from '@/shared/lib';

export async function finishUndoWindow(): Promise<void> {
  await act(async () => {
    jest.advanceTimersByTime(UNDO_WINDOW_MS);
    await Promise.resolve();
  });
}
