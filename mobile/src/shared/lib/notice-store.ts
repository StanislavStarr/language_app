import { create } from 'zustand';

export const NOTICE_DURATION_MS = 3000;
export const NOTICE_WITH_ACTION_DURATION_MS = 6000;

export type NoticeInput = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

export type Notice = NoticeInput & { id: number };

type NoticeState = {
  notice: Notice | null;
  show: (input: NoticeInput) => void;
  hide: () => void;
};

let nextId = 0;

export const useNoticeStore = create<NoticeState>((set) => ({
  notice: null,
  show: (input) => {
    nextId += 1;
    set({ notice: { ...input, id: nextId } });
  },
  hide: () => {
    set({ notice: null });
  },
}));

export function showNotice(input: NoticeInput): void {
  useNoticeStore.getState().show(input);
}

export function noticeDuration(notice: NoticeInput): number {
  return notice.onAction === undefined ? NOTICE_DURATION_MS : NOTICE_WITH_ACTION_DURATION_MS;
}
