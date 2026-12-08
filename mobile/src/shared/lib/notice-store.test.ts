import {
  NOTICE_DURATION_MS,
  NOTICE_WITH_ACTION_DURATION_MS,
  noticeDuration,
  showNotice,
  useNoticeStore,
} from './notice-store';

describe('notice store', () => {
  afterEach(() => {
    useNoticeStore.getState().hide();
  });

  it('shows the latest notice and hides it', () => {
    showNotice({ message: 'First' });
    showNotice({ message: 'Second' });

    expect(useNoticeStore.getState().notice?.message).toBe('Second');

    useNoticeStore.getState().hide();

    expect(useNoticeStore.getState().notice).toBeNull();
  });

  it('gives every notice its own id so the timer restarts', () => {
    showNotice({ message: 'Same' });
    const first = useNoticeStore.getState().notice?.id;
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
