import {
  NOTICE_DURATION_MS,
  NOTICE_WITH_ACTION_DURATION_MS,
  noticeDuration,
  showNotice,
  useNoticeStore,
} from './notice-store';

describe('notice store', () => {
  beforeEach(() => {
    useNoticeStore.setState({ notice: null, queue: [] });
  });

  it('shows notices one at a time in the order they arrive', () => {
    showNotice({ message: 'First' });
    showNotice({ message: 'Second' });

    expect(useNoticeStore.getState().notice?.message).toBe('First');

    useNoticeStore.getState().hide();
    expect(useNoticeStore.getState().notice?.message).toBe('Second');

    useNoticeStore.getState().hide();
    expect(useNoticeStore.getState().notice).toBeNull();
  });

  it('does not push out a notice that still offers undo', () => {
    showNotice({ message: 'Слово удалено', actionLabel: 'Отменить', onAction: jest.fn() });
    showNotice({ message: 'Слово добавлено' });

    expect(useNoticeStore.getState().notice?.message).toBe('Слово удалено');
  });

  it('lets an urgent notice jump the queue', () => {
    showNotice({ message: 'First', actionLabel: 'Отменить', onAction: jest.fn() });
    showNotice({ message: 'Queued' });
    showNotice({ message: 'Ошибка', immediate: true });

    expect(useNoticeStore.getState().notice?.message).toBe('Ошибка');
  });

  it('collapses repeated plain notices', () => {
    showNotice({ message: 'Слово добавлено' });
    showNotice({ message: 'Слово добавлено' });
    showNotice({ message: 'Слово добавлено' });

    expect(useNoticeStore.getState().queue).toHaveLength(0);
  });

  it('tells a notice when it becomes visible', () => {
    const onShow = jest.fn();
    showNotice({ message: 'First' });
    showNotice({ message: 'Second', onShow });

    expect(onShow).not.toHaveBeenCalled();
    useNoticeStore.getState().hide();

    expect(onShow).toHaveBeenCalledTimes(1);
  });

  it('gives every notice its own id so the timer restarts', () => {
    showNotice({ message: 'Same' });
    const first = useNoticeStore.getState().notice?.id;
    useNoticeStore.getState().hide();
    showNotice({ message: 'Same' });

    expect(useNoticeStore.getState().notice?.id).not.toBe(first);
  });

  it('keeps a notice with an action longer', () => {
    expect(noticeDuration({ message: 'Done' })).toBe(NOTICE_DURATION_MS);
    expect(noticeDuration({ message: 'Done', onAction: jest.fn() })).toBe(
      NOTICE_WITH_ACTION_DURATION_MS,
    );
  });
});
