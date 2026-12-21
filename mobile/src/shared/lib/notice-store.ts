import { create } from 'zustand';

export const NOTICE_DURATION_MS = 3000;
export const NOTICE_WITH_ACTION_DURATION_MS = 6000;

export type NoticeInput = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  onShow?: () => void;
  immediate?: boolean;
};

export type Notice = NoticeInput & { id: number };

type NoticeState = {
  notice: Notice | null;
  queue: readonly Notice[];
  show: (input: NoticeInput) => void;
  hide: () => void;
};

let nextId = 0;

export const useNoticeStore = create<NoticeState>((set, get) => ({
  notice: null,
  queue: [],
  show: (input) => {
    nextId += 1;
    const notice = { ...input, id: nextId };
    const current = get().notice;
    if (current === null || input.immediate === true) {
      set({ notice });
      notice.onShow?.();
      return;
    }
    const last = get().queue.at(-1) ?? current;
    if (
      input.onAction === undefined &&
      last.onAction === undefined &&
      last.message === input.message
    ) {
      return;
    }
    set((state) => ({ queue: [...state.queue, notice] }));
  },
  hide: () => {
    const [next, ...rest] = get().queue;
    set({ notice: next ?? null, queue: rest });
    next?.onShow?.();
  },
}));

export function showNotice(input: NoticeInput): void {
  useNoticeStore.getState().show(input);
}

export function noticeDuration(notice: NoticeInput): number {
  return notice.onAction === undefined ? NOTICE_DURATION_MS : NOTICE_WITH_ACTION_DURATION_MS;
}
