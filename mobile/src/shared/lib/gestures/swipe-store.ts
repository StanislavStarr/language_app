import { create } from 'zustand';

type SwipeState = {
  openRowId: string | null;
  touchedRowId: string | null;
  open: (rowId: string) => void;
  close: (rowId: string) => void;
  closeOpenRow: () => void;
  touch: (rowId: string) => void;
  closeOnOutsideTouch: () => void;
};

export function closeOpenSwipeRow() {
  useSwipeStore.getState().closeOpenRow();
}

export const useSwipeStore = create<SwipeState>((set) => ({
  openRowId: null,
  touchedRowId: null,
  open: (rowId) => {
    set({ openRowId: rowId });
  },
  close: (rowId) => {
    set((state) => (state.openRowId === rowId ? { openRowId: null } : state));
  },
  closeOpenRow: () => {
    set((state) => (state.openRowId === null ? state : { openRowId: null }));
  },
  touch: (rowId) => {
    set((state) => (state.touchedRowId === rowId ? state : { touchedRowId: rowId }));
  },
  closeOnOutsideTouch: () => {
    set((state) => {
      if (state.openRowId === null && state.touchedRowId === null) {
        return state;
      }
      if (state.openRowId === state.touchedRowId) {
        return { touchedRowId: null };
      }
      return { openRowId: null, touchedRowId: null };
    });
  },
}));
