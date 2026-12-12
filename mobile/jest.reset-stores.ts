import { useHiddenIdsStore, useNoticeStore } from '@/shared/lib';

afterEach(() => {
  jest.useRealTimers();
  useHiddenIdsStore.setState({ hiddenIds: [] });
  useNoticeStore.setState({ notice: null, queue: [] });
});
