import { create } from 'zustand';

type SwipeState = {
  openRowId: string | null;
  open: (rowId: string) => void;
  close: (rowId: string) => void;
};

export const useSwipeStore = create<SwipeState>((set) => ({
  openRowId: null,
  open: (rowId) => {
    set({ openRowId: rowId });
  },
  close: (rowId) => {
    set((state) => (state.openRowId === rowId ? { openRowId: null } : state));
  },
}));
