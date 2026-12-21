import { useMemo } from 'react';
import { create } from 'zustand';

import { getErrorMessage } from '@/shared/api';

import { NOTICE_WITH_ACTION_DURATION_MS, showNotice } from './notice-store';

export const UNDO_WINDOW_MS = NOTICE_WITH_ACTION_DURATION_MS;

type HiddenState = {
  hiddenIds: readonly string[];
  hide: (id: string) => void;
  unhide: (id: string) => void;
};

export const useHiddenIdsStore = create<HiddenState>((set) => ({
  hiddenIds: [],
  hide: (id) => {
    set((state) => ({ hiddenIds: [...state.hiddenIds, id] }));
  },
  unhide: (id) => {
    set((state) => ({ hiddenIds: state.hiddenIds.filter((hidden) => hidden !== id) }));
  },
}));

export function useWithoutHidden<T extends { id: string }>(items: readonly T[]): readonly T[] {
  const hiddenIds = useHiddenIdsStore((state) => state.hiddenIds);
  return useMemo(
    () => (hiddenIds.length === 0 ? items : items.filter((item) => !hiddenIds.includes(item.id))),
    [items, hiddenIds],
  );
}

type DeleteWithUndoInput = {
  id: string;
  message: string;
  commit: () => Promise<unknown>;
};

export function deleteWithUndo({ id, message, commit }: DeleteWithUndoInput): void {
  const { hide, unhide } = useHiddenIdsStore.getState();
  hide(id);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settled = false;
  const commitNow = () => {
    if (settled) {
      return;
    }
    settled = true;
    clearTimeout(timer);
    commit()
      .catch((error: unknown) => {
        showNotice({ message: getErrorMessage(error), immediate: true });
      })
      .finally(() => {
        unhide(id);
      });
  };
  showNotice({
    message,
    actionLabel: 'Отменить',
    onShow: () => {
      timer = setTimeout(commitNow, UNDO_WINDOW_MS);
    },
    onDismiss: commitNow,
    onAction: () => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      unhide(id);
    },
  });
}
